defmodule TheJudgement.Messages do
  @moduledoc """
  Messages context — 1-on-1 direct messages với realtime broadcast.

  Tối ưu hiệu năng:
  - Lưu cặp (user_a, user_b) theo thứ tự `a < b` → unique index → tra nhanh.
  - Denormalize `last_message_*` + `unread_*` trong bảng conversations → list inbox 1 query.
  - Cursor pagination theo `id` cho messages, theo `last_message_at` cho inbox.
  - Send message dùng 1 transaction: insert message + bump conversation counters.
  - Broadcast qua Phoenix.PubSub về 2 topic:
    * `conversation:{conv_id}` — push tin nhắn cho người đang mở chat
    * `inbox:{user_id}` — push event update cho danh sách bên trái
  """

  import Ecto.Query
  require Logger

  alias TheJudgement.{Repo, Accounts.User, Storage}
  alias TheJudgement.Storage.Streamer
  alias TheJudgement.Messages.{Conversation, Message, MessageMedia}

  @conv_topic_prefix "conversation:"
  @inbox_topic_prefix "inbox:"
  @preview_len 120

  @image_allowed_ext ~w(.jpg .jpeg .png .webp .gif)
  @image_allowed_mime ~w(image/jpeg image/png image/webp image/gif)
  @video_allowed_ext ~w(.mp4 .webm .mov)
  @video_allowed_mime ~w(video/mp4 video/webm video/quicktime)

  @image_max_bytes 10 * 1024 * 1024
  @video_max_bytes 2 * 1024 * 1024 * 1024
  @max_per_message 4

  def max_per_message, do: @max_per_message

  # ─── Topics ──────────────────────────────────────────────────────────────────

  def conversation_topic(conv_id), do: @conv_topic_prefix <> Integer.to_string(conv_id)
  def inbox_topic(user_id), do: @inbox_topic_prefix <> Integer.to_string(user_id)

  # ─── Helpers ─────────────────────────────────────────────────────────────────

  defp ordered_pair(%User{id: a_id}, %User{id: b_id}) when a_id < b_id, do: {a_id, b_id}
  defp ordered_pair(%User{id: a_id}, %User{id: b_id}), do: {b_id, a_id}

  defp other_user_id(%Conversation{user_a_id: a, user_b_id: b}, viewer_id) do
    if viewer_id == a, do: b, else: a
  end

  def member?(%Conversation{user_a_id: a, user_b_id: b}, user_id),
    do: user_id == a or user_id == b

  # ─── Get/Create ──────────────────────────────────────────────────────────────

  @doc """
  Tìm conversation 1-1 giữa hai user; nếu chưa có thì tạo mới.
  Idempotent — concurrent inserts được bắt bởi unique constraint, rồi fetch lại.
  """
  def get_or_create_conversation(%User{id: same}, %User{id: same}), do: {:error, :self}

  def get_or_create_conversation(%User{} = viewer, %User{} = other) do
    {a_id, b_id} = ordered_pair(viewer, other)

    case Repo.get_by(Conversation, user_a_id: a_id, user_b_id: b_id) do
      %Conversation{} = c ->
        {:ok, c}

      nil ->
        %Conversation{}
        |> Conversation.changeset(%{user_a_id: a_id, user_b_id: b_id})
        |> Repo.insert()
        |> case do
          {:ok, conv} -> {:ok, conv}
          {:error, _} ->
            # Bị bắt bởi unique constraint do race → fetch lại
            case Repo.get_by(Conversation, user_a_id: a_id, user_b_id: b_id) do
              %Conversation{} = c -> {:ok, c}
              nil -> {:error, :conflict}
            end
        end
    end
  end

  def get_conversation(id) when is_integer(id), do: Repo.get(Conversation, id)
  def get_conversation(id) when is_binary(id) do
    case Integer.parse(id) do
      {n, ""} -> Repo.get(Conversation, n)
      _ -> nil
    end
  end

  # ─── List inbox ──────────────────────────────────────────────────────────────

  @doc """
  Danh sách conversation của user, kèm `other_user` + `unread_count` cho viewer.
  Cursor: `before` là last_message_at (DateTime).
  """
  def list_conversations(%User{id: uid}, opts \\ []) do
    limit = Keyword.get(opts, :limit, 30) |> max(1) |> min(50)
    before = Keyword.get(opts, :before)

    base =
      from(c in Conversation,
        where: c.user_a_id == ^uid or c.user_b_id == ^uid,
        order_by: [desc: c.last_message_at, desc: c.id],
        limit: ^limit
      )

    convs =
      base
      |> maybe_before_dt(before)
      |> Repo.all()

    other_ids =
      convs
      |> Enum.map(fn c -> if c.user_a_id == uid, do: c.user_b_id, else: c.user_a_id end)
      |> Enum.uniq()

    users_map = load_users_map(other_ids)

    Enum.map(convs, fn c ->
      other_id = other_user_id(c, uid)
      unread = if c.user_a_id == uid, do: c.unread_a, else: c.unread_b

      %{
        conversation: c,
        other_user: Map.get(users_map, other_id),
        unread_count: unread
      }
    end)
  end

  defp maybe_before_dt(q, nil), do: q
  defp maybe_before_dt(q, %DateTime{} = dt), do: where(q, [c], c.last_message_at < ^dt)
  defp maybe_before_dt(q, _), do: q

  defp load_users_map([]), do: %{}

  defp load_users_map(ids) do
    from(u in User,
      where: u.id in ^ids,
      select: {u.id, %{id: u.id, username: u.username, avatar_url: u.avatar_url}}
    )
    |> Repo.all()
    |> Map.new()
  end

  # ─── Get conversation (hydrated for viewer) ──────────────────────────────────

  def get_conversation_for(%User{id: uid}, conv_id) do
    with %Conversation{} = c <- get_conversation(conv_id),
         true <- member?(c, uid) do
      other_id = other_user_id(c, uid)
      other = Repo.get(User, other_id)
      unread = if c.user_a_id == uid, do: c.unread_a, else: c.unread_b

      {:ok,
       %{
         conversation: c,
         other_user:
           other && %{id: other.id, username: other.username, avatar_url: other.avatar_url},
         unread_count: unread
       }}
    else
      nil -> {:error, :not_found}
      false -> {:error, :forbidden}
    end
  end

  # ─── Messages ────────────────────────────────────────────────────────────────

  @doc """
  List messages mới-nhất-trước, cursor `before` (id < before).
  Trả về [oldest..newest] để client append đúng thứ tự.
  """
  def list_messages(conv_id, opts \\ []) do
    limit = Keyword.get(opts, :limit, 30) |> max(1) |> min(100)
    before = Keyword.get(opts, :before)

    q =
      from(m in Message,
        where: m.conversation_id == ^conv_id,
        order_by: [desc: m.id],
        limit: ^limit,
        preload: [:media]
      )

    q
    |> maybe_before_id(before)
    |> Repo.all()
    |> Enum.reverse()
  end

  defp maybe_before_id(q, nil), do: q
  defp maybe_before_id(q, id) when is_integer(id), do: where(q, [m], m.id < ^id)
  defp maybe_before_id(q, id) when is_binary(id) do
    case Integer.parse(id) do
      {n, ""} -> where(q, [m], m.id < ^n)
      _ -> q
    end
  end

  defp maybe_before_id(q, _), do: q

  @doc """
  Gửi tin nhắn (text và/hoặc media). Atomic: insert + attach media + bump counters.
  - `body` có thể rỗng nếu có media.
  - `media_ids` là danh sách `MessageMedia.id` đã upload (chưa attach), của chính sender.
  Sau commit, broadcast `{:new_message, msg}` tới conversation topic và
  `{:conversation_updated, summary}` tới cả hai inbox topics.
  """
  def send_message(sender, conv, body, media_ids \\ [])

  def send_message(%User{id: sender_id} = sender, %Conversation{} = conv, body, media_ids)
      when is_binary(body) and is_list(media_ids) do
    cond do
      not member?(conv, sender_id) ->
        {:error, :forbidden}

      String.trim(body) == "" and media_ids == [] ->
        {:error, :empty}

      true ->
        do_send(sender, conv, body, media_ids)
    end
  end

  defp do_send(%User{id: sender_id} = _sender, %Conversation{id: conv_id} = conv, body, media_ids) do
    now = DateTime.utc_now()

    multi_result =
      Repo.transaction(fn ->
        cs =
          Message.changeset(%Message{}, %{
            conversation_id: conv_id,
            sender_id: sender_id,
            body: body
          })

        case Repo.insert(cs) do
          {:ok, msg} ->
            media = attach_media_to_message(sender_id, msg.id, media_ids)
            msg = %{msg | media: media}

            preview = build_preview(msg)
            unread_field = if conv.user_a_id == sender_id, do: :unread_b, else: :unread_a

            {1, _} =
              Repo.update_all(
                from(c in Conversation, where: c.id == ^conv_id),
                [
                  set: [
                    last_message_id: msg.id,
                    last_message_at: now,
                    last_message_preview: preview,
                    updated_at: now
                  ],
                  inc: [{unread_field, 1}]
                ]
              )

            msg

          {:error, cs} ->
            Repo.rollback(cs)
        end
      end)

    case multi_result do
      {:ok, msg} ->
        updated_conv = Repo.get(Conversation, conv_id)
        broadcast_new_message(updated_conv, msg)
        {:ok, msg, updated_conv}

      other ->
        other
    end
  end

  defp attach_media_to_message(_sender_id, _msg_id, []), do: []

  defp attach_media_to_message(sender_id, msg_id, media_ids) do
    ids =
      media_ids
      |> Enum.map(&normalize_id/1)
      |> Enum.reject(&is_nil/1)
      |> Enum.uniq()
      |> Enum.take(@max_per_message)

    if ids == [] do
      []
    else
      now = DateTime.utc_now() |> DateTime.truncate(:second)

      ids
      |> Enum.with_index()
      |> Enum.each(fn {media_id, pos} ->
        from(m in MessageMedia,
          where: m.id == ^media_id and m.user_id == ^sender_id and is_nil(m.message_id)
        )
        |> Repo.update_all(set: [message_id: msg_id, position: pos, updated_at: now])
      end)

      from(m in MessageMedia,
        where: m.message_id == ^msg_id,
        order_by: [asc: m.position, asc: m.id]
      )
      |> Repo.all()
    end
  end

  defp normalize_id(id) when is_integer(id), do: id

  defp normalize_id(id) when is_binary(id) do
    case Integer.parse(id) do
      {n, ""} when n > 0 -> n
      _ -> nil
    end
  end

  defp normalize_id(_), do: nil

  defp build_preview(%Message{body: body, media: media}) do
    text = preview_text(body)

    cond do
      text != "" -> text
      is_list(media) and Enum.any?(media, &(&1.kind == "image")) -> "[Ảnh]"
      is_list(media) and Enum.any?(media, &(&1.kind == "video")) -> "[Video]"
      true -> nil
    end
  end

  defp preview_text(nil), do: ""

  defp preview_text(body) do
    trimmed = String.trim(body)
    if String.length(trimmed) > @preview_len,
      do: String.slice(trimmed, 0, @preview_len) <> "…",
      else: trimmed
  end

  defp broadcast_new_message(%Conversation{} = conv, %Message{} = msg) do
    Phoenix.PubSub.broadcast(
      TheJudgement.PubSub,
      conversation_topic(conv.id),
      {:new_message, msg}
    )

    summary_a = inbox_summary(conv, conv.user_a_id)
    summary_b = inbox_summary(conv, conv.user_b_id)

    Phoenix.PubSub.broadcast(
      TheJudgement.PubSub,
      inbox_topic(conv.user_a_id),
      {:conversation_updated, summary_a}
    )

    Phoenix.PubSub.broadcast(
      TheJudgement.PubSub,
      inbox_topic(conv.user_b_id),
      {:conversation_updated, summary_b}
    )
  end

  defp inbox_summary(%Conversation{} = c, viewer_id) do
    %{
      conversation_id: c.id,
      other_user_id: other_user_id(c, viewer_id),
      last_message_id: c.last_message_id,
      last_message_at: c.last_message_at,
      last_message_preview: c.last_message_preview,
      unread_count: if(viewer_id == c.user_a_id, do: c.unread_a, else: c.unread_b)
    }
  end

  # ─── Mark read ───────────────────────────────────────────────────────────────

  @doc """
  Reset unread counter cho viewer trong conversation. Broadcast inbox cập nhật.
  """
  def mark_read(%User{id: uid}, %Conversation{} = conv) do
    if not member?(conv, uid) do
      {:error, :forbidden}
    else
      field = if conv.user_a_id == uid, do: :unread_a, else: :unread_b

      {n, _} =
        Repo.update_all(
          from(c in Conversation, where: c.id == ^conv.id and field(c, ^field) > 0),
          set: [{field, 0}]
        )

      if n > 0 do
        updated = Repo.get(Conversation, conv.id)

        Phoenix.PubSub.broadcast(
          TheJudgement.PubSub,
          inbox_topic(uid),
          {:conversation_updated, inbox_summary(updated, uid)}
        )
      end

      :ok
    end
  end

  # ─── Total unread (cho badge) ────────────────────────────────────────────────

  # ─── Media upload ────────────────────────────────────────────────────────────

  @doc """
  Stream upload media (ảnh/video) cho 1 user. File chưa attach vào message nào.
  Frontend sẽ truyền `media_ids` vào `send_message` để gắn.
  """
  def stream_upload_for_user(%User{} = user, conn, filename, content_type) do
    with {:ok, kind, ext} <- detect_kind(filename, content_type) do
      key = build_media_key(user, ext)
      max = if kind == "video", do: @video_max_bytes, else: @image_max_bytes

      case Streamer.stream_upload(conn, key, content_type, max) do
        {:ok, url, total_size, conn} ->
          attrs = %{
            kind: kind,
            url: url,
            content_type: content_type,
            byte_size: total_size,
            user_id: user.id
          }

          case MessageMedia.changeset(%MessageMedia{}, attrs) |> Repo.insert() do
            {:ok, media} ->
              {:ok, media, conn}

            {:error, _} = err ->
              Storage.delete(extract_key(url))
              err
          end

        {:error, _} = err ->
          err
      end
    end
  end

  defp detect_kind(filename, content_type) do
    ext = filename |> to_string() |> Path.extname() |> String.downcase()
    ct = to_string(content_type)

    cond do
      ext in @image_allowed_ext and (ct == "" or ct in @image_allowed_mime) ->
        {:ok, "image", ext}

      ext in @video_allowed_ext and (ct == "" or ct in @video_allowed_mime) ->
        {:ok, "video", ext}

      true ->
        {:error, :invalid_media_type}
    end
  end

  defp build_media_key(%User{id: user_id}, ext) do
    "messages/#{user_id}_#{:erlang.system_time(:millisecond)}_#{random_suffix()}#{ext}"
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.url_encode64(padding: false)
  end

  defp extract_key(url) when is_binary(url) do
    # url là `<endpoint>/<bucket>/<key>` — lấy phần `messages/...`
    case Regex.run(~r{/messages/[^?\s]+}, url) do
      [path] -> String.trim_leading(path, "/")
      _ -> ""
    end
  end

  defp extract_key(_), do: ""

  # ─── Total unread ────────────────────────────────────────────────────────────

  def total_unread(%User{id: uid}) do
    q =
      from(c in Conversation,
        where:
          (c.user_a_id == ^uid and c.unread_a > 0) or
            (c.user_b_id == ^uid and c.unread_b > 0),
        select:
          sum(
            fragment(
              "CASE WHEN ? = ? THEN ? ELSE ? END",
              c.user_a_id,
              ^uid,
              c.unread_a,
              c.unread_b
            )
          )
      )

    Repo.one(q) || 0
  end
end
