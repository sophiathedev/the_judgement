defmodule TheJudgement.Notifications do
  @moduledoc """
  Notifications context — emit + query + hydrate + PubSub broadcast.

  Aggregation: 1 row duy nhất cho mỗi (recipient_id, type, target_type, target_id).
  Mọi event mới ghi đè actor_ids (tối đa 10 mới nhất) + tăng actors_count nếu actor mới,
  đẩy is_read về false để re-unread.
  """

  import Ecto.Query

  alias TheJudgement.{Repo, Notifications.Notification}
  alias TheJudgement.Accounts.User
  alias TheJudgement.Posts.{Post, Comment}

  @actor_cap 10
  @topic_prefix "notifications:"

  # ─── Emit ────────────────────────────────────────────────────────────────────

  @doc """
  Upsert một event. Bỏ qua nếu actor == recipient (self-action).
  Sau khi upsert, broadcast `{:notification, notif}` về topic của recipient.
  """
  def emit(type, %{recipient_id: rid, actor_id: aid, target_type: tt, target_id: ti})
      when aid != rid and not is_nil(rid) do
    now = DateTime.utc_now()

    result =
      Repo.transaction(fn ->
        existing = find_for_update(rid, type, tt, ti)
        upsert(existing, %{
          recipient_id: rid,
          type: type,
          target_type: tt,
          target_id: ti,
          actor_id: aid,
          now: now
        })
      end)

    case result do
      {:ok, notif} ->
        broadcast(notif)
        {:ok, notif}

      other ->
        other
    end
  end

  def emit(_type, _attrs), do: :ignored

  defp find_for_update(rid, type, tt, ti) do
    from(n in Notification,
      where:
        n.recipient_id == ^rid and
          n.type == ^type and
          n.target_type == ^tt and
          n.target_id == ^ti,
      lock: "FOR UPDATE"
    )
    |> Repo.one()
  end

  defp upsert(nil, %{
         recipient_id: rid,
         type: type,
         target_type: tt,
         target_id: ti,
         actor_id: aid,
         now: now
       }) do
    %Notification{}
    |> Notification.changeset(%{
      recipient_id: rid,
      type: type,
      target_type: tt,
      target_id: ti,
      actor_ids: [aid],
      actors_count: 1,
      last_actor_id: aid,
      last_event_at: now,
      is_read: false,
      read_at: nil
    })
    |> Repo.insert!()
  end

  defp upsert(%Notification{} = n, %{actor_id: aid, now: now}) do
    new_actors =
      [aid | Enum.reject(n.actor_ids, &(&1 == aid))]
      |> Enum.take(@actor_cap)

    new_count = if aid in n.actor_ids, do: n.actors_count, else: n.actors_count + 1

    n
    |> Notification.changeset(%{
      actor_ids: new_actors,
      actors_count: new_count,
      last_actor_id: aid,
      last_event_at: now,
      is_read: false,
      read_at: nil
    })
    |> Repo.update!()
  end

  # ─── Query ───────────────────────────────────────────────────────────────────

  @doc "List 30 notifications mới nhất, kèm hydrate target + actors."
  def list_for(%User{id: uid}, opts \\ []) do
    limit = Keyword.get(opts, :limit, 30) |> max(1) |> min(50)
    before = Keyword.get(opts, :before)

    Notification
    |> where([n], n.recipient_id == ^uid)
    |> maybe_before(before)
    |> order_by([n], desc: n.last_event_at, desc: n.id)
    |> limit(^limit)
    |> Repo.all()
    |> hydrate()
  end

  defp maybe_before(q, nil), do: q
  defp maybe_before(q, %DateTime{} = dt), do: where(q, [n], n.last_event_at < ^dt)

  def count_unread(%User{id: uid}) do
    Repo.aggregate(
      from(n in Notification, where: n.recipient_id == ^uid and n.is_read == false),
      :count,
      :id
    )
  end

  def mark_read(%User{id: uid}, notif_id) do
    with {id, ""} <- to_id(notif_id) do
      {n, _} =
        from(no in Notification,
          where: no.id == ^id and no.recipient_id == ^uid and no.is_read == false
        )
        |> Repo.update_all(set: [is_read: true, read_at: DateTime.utc_now()])

      if n > 0, do: broadcast_unread_count(uid)
      :ok
    else
      _ -> {:error, :not_found}
    end
  end

  def mark_all_read(%User{id: uid}) do
    from(n in Notification,
      where: n.recipient_id == ^uid and n.is_read == false
    )
    |> Repo.update_all(set: [is_read: true, read_at: DateTime.utc_now()])

    broadcast_unread_count(uid)
    :ok
  end

  defp to_id(id) when is_integer(id), do: {id, ""}
  defp to_id(id) when is_binary(id), do: Integer.parse(id)
  defp to_id(_), do: :error

  # ─── Hydrate ─────────────────────────────────────────────────────────────────

  @doc "Hydrate 1 notification — dùng từ Channel khi broadcast."
  def hydrate_one(%Notification{} = notif), do: hydrate([notif]) |> hd()

  defp hydrate(notifs) do
    actor_ids = notifs |> Enum.flat_map(& &1.actor_ids) |> Enum.uniq()
    actors_map = load_actors_map(actor_ids)

    post_ids = for n <- notifs, n.target_type == "post", do: n.target_id
    comment_ids = for n <- notifs, n.target_type == "comment", do: n.target_id
    user_ids = for n <- notifs, n.target_type == "user", do: n.target_id

    posts_map = load_posts_map(post_ids)
    comments_map = load_comments_map(comment_ids)
    users_map = load_users_map(user_ids)

    Enum.map(notifs, fn n ->
      n
      |> Map.put(:actors_hydrated, hydrate_actors(n.actor_ids, actors_map))
      |> Map.put(:target_hydrated, hydrate_target(n, posts_map, comments_map, users_map))
    end)
  end

  defp hydrate_actors(ids, map) do
    ids
    |> Enum.map(&Map.get(map, &1))
    |> Enum.reject(&is_nil/1)
  end

  defp load_actors_map([]), do: %{}

  defp load_actors_map(ids) do
    from(u in User,
      where: u.id in ^ids,
      select: {u.id, %{id: u.id, username: u.username, avatar_url: u.avatar_url}}
    )
    |> Repo.all()
    |> Map.new()
  end

  defp load_posts_map([]), do: %{}

  defp load_posts_map(ids) do
    from(p in Post,
      where: p.id in ^ids,
      select: {p.id, %{id: p.id, body: p.body}}
    )
    |> Repo.all()
    |> Enum.map(fn {id, p} -> {id, %{id: id, body_preview: preview(p.body)}} end)
    |> Map.new()
  end

  defp load_comments_map([]), do: %{}

  defp load_comments_map(ids) do
    from(c in Comment,
      where: c.id in ^ids,
      select: {c.id, %{id: c.id, body: c.body, post_id: c.post_id}}
    )
    |> Repo.all()
    |> Enum.map(fn {id, c} ->
      {id, %{id: id, post_id: c.post_id, body_preview: preview(c.body)}}
    end)
    |> Map.new()
  end

  defp load_users_map([]), do: %{}

  defp load_users_map(ids) do
    from(u in User,
      where: u.id in ^ids,
      select: {u.id, %{id: u.id, username: u.username}}
    )
    |> Repo.all()
    |> Map.new()
  end

  defp hydrate_target(%Notification{target_type: "post", target_id: id}, posts_map, _, _),
    do: Map.get(posts_map, id)

  defp hydrate_target(%Notification{target_type: "comment", target_id: id}, _, comments_map, _),
    do: Map.get(comments_map, id)

  defp hydrate_target(%Notification{target_type: "user", target_id: id}, _, _, users_map),
    do: Map.get(users_map, id)

  defp preview(nil), do: nil

  defp preview(body) do
    trimmed = String.trim(body)
    if String.length(trimmed) > 120, do: String.slice(trimmed, 0, 120) <> "…", else: trimmed
  end

  # ─── PubSub ──────────────────────────────────────────────────────────────────

  def topic(user_id), do: @topic_prefix <> Integer.to_string(user_id)

  defp broadcast(%Notification{recipient_id: rid} = notif) do
    Phoenix.PubSub.broadcast(
      TheJudgement.PubSub,
      topic(rid),
      {:notification, notif}
    )
  end

  defp broadcast_unread_count(rid) do
    Phoenix.PubSub.broadcast(
      TheJudgement.PubSub,
      topic(rid),
      {:unread_count_changed, rid}
    )
  end
end
