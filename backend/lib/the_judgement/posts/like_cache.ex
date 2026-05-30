defmodule TheJudgement.Posts.LikeCache do
  @moduledoc """
  Cachex-backed write-through cache cho polymorphic likes (Post + Comment).

  Cùng infra như trước, nhưng key thêm `type :: :post | :comment`:
  - `{:state,   user_id, type, id}` → `:liked | :unliked`
  - `{:delta,   type, id}`           → integer (delta so với DB)
  - `{:pending, user_id, type, id}` → `:like | :unlike` (event chờ flush)

  Toggle qua `Cachex.transaction!/3` lock 3 key tương ứng — atomic.
  """
  import Ecto.Query

  alias TheJudgement.Repo
  alias TheJudgement.Posts.Like
  alias TheJudgement.Posts.Post
  alias TheJudgement.Posts.Comment

  @cache :likes_cache
  @types [:post, :comment]

  # ─── Supervision ────────────────────────────────────────────────────────────

  def child_spec(_opts) do
    %{
      id: __MODULE__,
      start: {Cachex, :start_link, [[name: @cache]]},
      type: :worker
    }
  end

  def cache_name, do: @cache

  # ─── Public API ─────────────────────────────────────────────────────────────

  def like(user_id, type, id) when type in @types, do: toggle(user_id, type, id, :like)
  def unlike(user_id, type, id) when type in @types, do: toggle(user_id, type, id, :unlike)

  defp toggle(user_id, type, id, action) do
    s_key = state_key(user_id, type, id)
    d_key = delta_key(type, id)
    p_key = pending_key(user_id, type, id)

    Cachex.transaction!(@cache, [s_key, d_key, p_key], fn cache ->
      current = effective_state(cache, user_id, type, id)

      cond do
        action == :like and current == :liked ->
          %{liked: true, likes_count: count(cache, type, id)}

        action == :unlike and current == :unliked ->
          %{liked: false, likes_count: count(cache, type, id)}

        true ->
          new_state = if action == :like, do: :liked, else: :unliked
          {:ok, _} = Cachex.put(cache, s_key, new_state)
          {:ok, _} = Cachex.put(cache, p_key, action)

          change = if action == :like, do: 1, else: -1
          {:ok, _} = Cachex.incr(cache, d_key, change)

          %{liked: new_state == :liked, likes_count: count(cache, type, id)}
      end
    end)
    |> then(&{:ok, &1})
  end

  def liked?(nil, _type, _id), do: false

  def liked?(user_id, type, id) when type in @types do
    case Cachex.get!(@cache, state_key(user_id, type, id)) do
      :liked -> true
      :unliked -> false
      nil -> db_liked?(user_id, type, id)
    end
  end

  def liked_map(nil, _type, _ids), do: %{}
  def liked_map(_user_id, _type, []), do: %{}

  def liked_map(user_id, type, ids) when type in @types do
    type_str = Atom.to_string(type)

    db_set =
      Like
      |> where(
        [l],
        l.user_id == ^user_id and l.likable_type == ^type_str and l.likable_id in ^ids
      )
      |> select([l], l.likable_id)
      |> Repo.all()
      |> MapSet.new()

    Enum.reduce(ids, %{}, fn id, acc ->
      liked =
        case Cachex.get!(@cache, state_key(user_id, type, id)) do
          :liked -> true
          :unliked -> false
          nil -> MapSet.member?(db_set, id)
        end

      Map.put(acc, id, liked)
    end)
  end

  def count_for(%Post{id: id, likes_count: db}), do: count_for(:post, id, db)
  def count_for(%Comment{id: id, likes_count: db}), do: count_for(:comment, id, db)

  def count_for(type, id, db_count) when type in @types do
    delta = Cachex.get!(@cache, delta_key(type, id)) || 0
    max(0, db_count + delta)
  end

  @doc """
  Drain pending events. Returns `[{user_id, type, id, action}]`.
  """
  def drain_pending do
    {:ok, all_keys} = Cachex.keys(@cache)

    all_keys
    |> Enum.filter(&match?({:pending, _, _, _}, &1))
    |> Enum.flat_map(fn {:pending, user_id, type, id} = key ->
      case Cachex.take(@cache, key) do
        {:ok, nil} -> []
        {:ok, action} -> [{user_id, type, id, action}]
      end
    end)
  end

  def commit_delta(type, id, drained_delta) when type in @types do
    key = delta_key(type, id)

    Cachex.transaction!(@cache, [key], fn cache ->
      current = Cachex.get!(cache, key) || 0
      remaining = current - drained_delta

      if remaining == 0 do
        Cachex.del(cache, key)
      else
        Cachex.put(cache, key, remaining)
      end
    end)

    :ok
  end

  # ─── Internals ──────────────────────────────────────────────────────────────

  defp state_key(user_id, type, id), do: {:state, user_id, type, id}
  defp delta_key(type, id), do: {:delta, type, id}
  defp pending_key(user_id, type, id), do: {:pending, user_id, type, id}

  defp effective_state(cache, user_id, type, id) do
    case Cachex.get!(cache, state_key(user_id, type, id)) do
      :liked -> :liked
      :unliked -> :unliked
      nil -> if db_liked?(user_id, type, id), do: :liked, else: :unliked
    end
  end

  defp count(cache, type, id) do
    db = fetch_db_count(type, id)
    delta = Cachex.get!(cache, delta_key(type, id)) || 0
    max(0, db + delta)
  end

  defp db_liked?(user_id, type, id) do
    type_str = Atom.to_string(type)

    Repo.exists?(
      from l in Like,
        where: l.user_id == ^user_id and l.likable_type == ^type_str and l.likable_id == ^id
    )
  end

  defp fetch_db_count(:post, id) do
    Repo.one(from p in Post, where: p.id == ^id, select: p.likes_count) || 0
  end

  defp fetch_db_count(:comment, id) do
    Repo.one(from c in Comment, where: c.id == ^id, select: c.likes_count) || 0
  end
end
