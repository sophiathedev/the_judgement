defmodule TheJudgement.Posts.LikeFlushWorker do
  @moduledoc """
  Oban worker chạy mỗi phút (timezone Asia/Ho_Chi_Minh).

  Drain pending events từ LikeCache (polymorphic), apply xuống DB:
  - `:like`   → INSERT INTO likes (user_id, likable_type, likable_id) ON CONFLICT DO NOTHING
  - `:unlike` → DELETE FROM likes WHERE user_id = ? AND likable_type = ? AND likable_id = ?

  Sau khi flush, sync `posts.likes_count` / `comments.likes_count` từ count thực tế
  trong DB, đồng thời commit delta về 0 trong cache.
  """
  use Oban.Worker, queue: :likes, max_attempts: 3

  require Logger
  import Ecto.Query

  alias TheJudgement.Repo
  alias TheJudgement.Posts.Like
  alias TheJudgement.Posts.LikeCache
  alias TheJudgement.Posts.Post
  alias TheJudgement.Posts.Comment

  @impl Oban.Worker
  def perform(_job) do
    events = LikeCache.drain_pending()

    if events == [] do
      :ok
    else
      flush(events)
    end
  end

  defp flush(events) do
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    # Group theo type để dispatch sang đúng bảng
    by_type = Enum.group_by(events, fn {_u, t, _id, _a} -> t end)

    # Delta cộng dồn theo (type, id) — để commit về cache sau khi flush
    deltas =
      Enum.reduce(events, %{}, fn {_uid, type, id, action}, acc ->
        change = if action == :like, do: 1, else: -1
        Map.update(acc, {type, id}, change, &(&1 + change))
      end)

    Repo.transaction(fn ->
      Enum.each(by_type, fn {type, evs} -> flush_type(type, evs, now) end)
    end)

    Enum.each(deltas, fn {{type, id}, drained} ->
      LikeCache.commit_delta(type, id, drained)
    end)

    Logger.debug("LikeFlushWorker flushed #{length(events)} events")
    :ok
  end

  defp flush_type(type, events, now) do
    type_str = Atom.to_string(type)
    {likes, unlikes} = Enum.split_with(events, fn {_, _, _, action} -> action == :like end)

    # Insert (idempotent qua unique constraint)
    if likes != [] do
      rows =
        Enum.map(likes, fn {uid, _type, id, _action} ->
          %{
            user_id: uid,
            likable_type: type_str,
            likable_id: id,
            inserted_at: now,
            updated_at: now
          }
        end)

      Repo.insert_all(Like, rows,
        on_conflict: :nothing,
        conflict_target: [:user_id, :likable_type, :likable_id]
      )
    end

    # Delete cho unlikes
    Enum.each(unlikes, fn {uid, _type, id, _action} ->
      Repo.delete_all(
        from l in Like,
          where: l.user_id == ^uid and l.likable_type == ^type_str and l.likable_id == ^id
      )
    end)

    # Đồng bộ likes_count
    affected_ids = events |> Enum.map(fn {_, _, id, _} -> id end) |> Enum.uniq()
    sync_counts(type, type_str, affected_ids)
  end

  defp sync_counts(_type, _type_str, []), do: :ok

  defp sync_counts(type, type_str, ids) do
    counts =
      Like
      |> where([l], l.likable_type == ^type_str and l.likable_id in ^ids)
      |> group_by([l], l.likable_id)
      |> select([l], {l.likable_id, count(l.id)})
      |> Repo.all()
      |> Map.new()

    schema = if type == :post, do: Post, else: Comment

    Enum.each(ids, fn id ->
      c = Map.get(counts, id, 0)
      Repo.update_all(from(r in schema, where: r.id == ^id), set: [likes_count: c])
    end)
  end
end
