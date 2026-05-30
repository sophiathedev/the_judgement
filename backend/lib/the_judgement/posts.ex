defmodule TheJudgement.Posts do
  import Ecto.Query

  alias TheJudgement.Repo
  alias TheJudgement.Posts.Post
  alias TheJudgement.Posts.Hashtag
  alias TheJudgement.Posts.Comment
  alias TheJudgement.Posts.Like
  alias TheJudgement.Posts.LikeCache
  alias TheJudgement.Posts.Bookmark
  alias TheJudgement.Media
  alias TheJudgement.Polls
  alias TheJudgement.Notifications

  @hashtag_regex ~r/#([a-zA-Z0-9_\x{00C0}-\x{024F}]+)/u

  # Preload chuẩn cho post. `repost_of` được preload 1 cấp (không lồng tiếp) — bài gốc kèm
  # user/hashtags/media/poll để FE render card lồng.
  @post_preloads [
    :user,
    :hashtags,
    :media,
    poll: :options,
    repost_of: [:user, :hashtags, :media, poll: :options]
  ]

  # ─── Public API ───────────────────────────────────────────────────────────────

  @default_page_size 10
  @max_page_size 50

  @doc """
  List posts với cursor-based pagination (id descending).

  Opts:
  - `:limit` — số post tối đa (default 10, max 50)
  - `:before_id` — chỉ trả posts có id < giá trị này
  """
  def list_posts(opts \\ []) do
    limit = clamp_limit(opts[:limit])
    before_id = opts[:before_id]

    Post
    |> where([p], p.is_draft == false and is_nil(p.deleted_at))
    |> maybe_before(before_id)
    |> order_by([p], desc_nulls_last: p.published_at, desc: p.id)
    |> limit(^limit)
    |> Repo.all()
    |> Repo.preload(@post_preloads)
  end

  defp maybe_before(query, nil), do: query
  defp maybe_before(query, id) when is_integer(id), do: where(query, [p], p.id < ^id)

  defp clamp_limit(nil), do: @default_page_size
  defp clamp_limit(n) when is_integer(n) and n > 0, do: min(n, @max_page_size)
  defp clamp_limit(_), do: @default_page_size

  def default_page_size, do: @default_page_size

  @doc """
  Lấy 1 post công khai (không draft) kèm preloads. Trả {:ok, post} hoặc {:error, :not_found}.
  """
  def get_post(id) do
    with {pid, ""} <- normalize_id(id),
         %Post{is_draft: false, deleted_at: nil} = post <- Repo.get(Post, pid) do
      {:ok, Repo.preload(post, @post_preloads)}
    else
      _ -> {:error, :not_found}
    end
  end

  def list_posts_by_user(user, limit \\ 20) do
    Post
    |> where([p], p.user_id == ^user.id and p.is_draft == false and is_nil(p.deleted_at))
    |> order_by([p], desc_nulls_last: p.published_at, desc: p.id)
    |> limit(^limit)
    |> Repo.all()
    |> Repo.preload(@post_preloads)
  end

  def count_public_posts_by_user(user) do
    Post
    |> where([p], p.user_id == ^user.id and p.is_draft == false and is_nil(p.deleted_at))
    |> Repo.aggregate(:count, :id)
  end

  def list_drafts(user, limit \\ 50) do
    Post
    |> where([p], p.user_id == ^user.id and p.is_draft == true)
    |> order_by([p], desc: p.inserted_at, desc: p.id)
    |> limit(^limit)
    |> Repo.all()
    |> Repo.preload([:user, :hashtags, :media])
  end

  def create_post(user, attrs) do
    is_draft = Map.get(attrs, "is_draft", false)
    body = String.trim(Map.get(attrs, "body", ""))
    names = extract_hashtag_names(body)
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    post_attrs = %{
      "body" => body,
      "user_id" => user.id,
      "is_draft" => is_draft,
      "published_at" => if(is_draft, do: nil, else: now)
    }

    Repo.transaction(fn ->
      changeset = Post.changeset(%Post{}, post_attrs)

      case Repo.insert(changeset) do
        {:ok, post} ->
          hashtags = if is_draft, do: [], else: find_or_create_all(names)

          post =
            if hashtags != [] do
              assoc_post =
                post
                |> Repo.preload(:hashtags)
                |> Ecto.Changeset.change()
                |> Ecto.Changeset.put_assoc(:hashtags, hashtags)
                |> Repo.update!()

              increment_posts_count(hashtags)
              assoc_post
            else
              post
            end

          # Gắn media (nếu có) — chỉ chấp nhận media do user upload và chưa thuộc post nào
          media_ids = Map.get(attrs, "media_ids", [])
          if is_list(media_ids) and media_ids != [] do
            Media.attach_to_post(user, post.id, media_ids)
          end

          # Poll chỉ áp dụng cho post đã publish (không hỗ trợ trong draft)
          poll_attrs = if is_draft, do: nil, else: Map.get(attrs, "poll")

          case Polls.create_for_post(post, poll_attrs) do
            {:ok, _poll_or_nil} ->
              Repo.preload(post, @post_preloads)

            {:error, poll_changeset} ->
              Repo.rollback(poll_changeset)
          end

        {:error, changeset} ->
          Repo.rollback(changeset)
      end
    end)
  end

  def publish_draft(user, post_id) do
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    with %Post{is_draft: true} = post <- Repo.get_by(Post, id: post_id, user_id: user.id) do
      names = extract_hashtag_names(post.body)

      Repo.transaction(fn ->
        changeset = Post.changeset(post, %{"is_draft" => false, "published_at" => now})

        case Repo.update(changeset) do
          {:ok, updated} ->
            hashtags = find_or_create_all(names)

            updated =
              if hashtags != [] do
                assoc =
                  updated
                  |> Repo.preload(:hashtags)
                  |> Ecto.Changeset.change()
                  |> Ecto.Changeset.put_assoc(:hashtags, hashtags)
                  |> Repo.update!()

                increment_posts_count(hashtags)
                assoc
              else
                updated
              end

            Repo.preload(updated, @post_preloads)

          {:error, changeset} ->
            Repo.rollback(changeset)
        end
      end)
    else
      nil -> {:error, :not_found}
      %Post{is_draft: false} -> {:error, :already_published}
    end
  end

  def update_draft(user, post_id, attrs) do
    with %Post{is_draft: true} = post <- Repo.get_by(Post, id: post_id, user_id: user.id) do
      body = String.trim(Map.get(attrs, "body", ""))
      changeset = Post.changeset(post, %{"body" => body})

      case Repo.update(changeset) do
        {:ok, updated} -> {:ok, Repo.preload(updated, [:user, :hashtags, :media])}
        {:error, cs} -> {:error, cs}
      end
    else
      nil -> {:error, :not_found}
      %Post{is_draft: false} -> {:error, :not_found}
    end
  end

  def delete_post(user, post_id) do
    case Repo.get_by(Post, id: post_id, user_id: user.id) do
      nil ->
        {:error, :not_found}

      post ->
        # Cascade FK xoá comments + posts row. Likes phải dọn thủ công vì là polymorphic
        # (không có FK trực tiếp tới posts/comments).
        Repo.transaction(fn ->
          comment_ids =
            Comment
            |> where([c], c.post_id == ^post.id)
            |> select([c], c.id)
            |> Repo.all()

          # Xoá likes của post + của mọi comment thuộc post
          Repo.delete_all(
            from l in Like,
              where: l.likable_type == "post" and l.likable_id == ^post.id
          )

          if comment_ids != [] do
            Repo.delete_all(
              from l in Like,
                where: l.likable_type == "comment" and l.likable_id in ^comment_ids
            )
          end

          Repo.delete!(post)
        end)
    end
  end

  def list_trending_hashtags(limit \\ 10) do
    Hashtag
    |> where([h], h.posts_count > 0)
    |> order_by([h], desc: h.posts_count)
    |> limit(^limit)
    |> Repo.all()
  end

  def search_hashtags(prefix, limit \\ 5) do
    normalized = String.downcase(prefix)

    Hashtag
    |> where([h], ilike(h.name, ^"#{normalized}%"))
    |> order_by([h], desc: h.posts_count)
    |> limit(^limit)
    |> Repo.all()
  end

  @search_limit_default 30
  @search_limit_max 50

  def search_posts(q, opts \\ []) when is_binary(q) do
    trimmed = String.trim(q)
    limit = clamp_search_limit(opts[:limit])

    if trimmed == "" do
      []
    else
      pattern = "%#{escape_like(trimmed)}%"

      Post
      |> where([p], p.is_draft == false and is_nil(p.deleted_at))
      |> where([p], ilike(p.body, ^pattern))
      |> order_by([p], desc_nulls_last: p.published_at, desc: p.id)
      |> limit(^limit)
      |> Repo.all()
      |> Repo.preload(@post_preloads)
    end
  end

  defp clamp_search_limit(nil), do: @search_limit_default
  defp clamp_search_limit(n) when is_integer(n) and n > 0, do: min(n, @search_limit_max)
  defp clamp_search_limit(_), do: @search_limit_default

  defp escape_like(s),
    do:
      s
      |> String.replace("\\", "\\\\")
      |> String.replace("%", "\\%")
      |> String.replace("_", "\\_")

  @doc """
  Like 1 post — đi qua LikeCache (write-through, polymorphic).
  Trả về `{:ok, %{liked: true, likes_count: n}}` hoặc `{:error, :not_found}`.
  """
  def like_post(user, post_id) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{is_draft: false, deleted_at: nil, user_id: owner_id} <- Repo.get(Post, pid) do
      result = LikeCache.like(user.id, :post, pid)

      Notifications.emit("like_post", %{
        recipient_id: owner_id,
        actor_id: user.id,
        target_type: "post",
        target_id: pid
      })

      result
    else
      _ -> {:error, :not_found}
    end
  end

  def unlike_post(user, post_id) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{} <- Repo.get(Post, pid) do
      LikeCache.unlike(user.id, :post, pid)
    else
      _ -> {:error, :not_found}
    end
  end

  def like_comment(user, comment_id) do
    with {cid, ""} <- normalize_id(comment_id),
         %Comment{deleted_at: nil, user_id: owner_id} <- Repo.get(Comment, cid) do
      result = LikeCache.like(user.id, :comment, cid)

      Notifications.emit("like_comment", %{
        recipient_id: owner_id,
        actor_id: user.id,
        target_type: "comment",
        target_id: cid
      })

      result
    else
      _ -> {:error, :not_found}
    end
  end

  def unlike_comment(user, comment_id) do
    with {cid, ""} <- normalize_id(comment_id),
         %Comment{} <- Repo.get(Comment, cid) do
      LikeCache.unlike(user.id, :comment, cid)
    else
      _ -> {:error, :not_found}
    end
  end

  # ─── Bookmarks ────────────────────────────────────────────────────────────────

  @doc """
  Bookmark 1 post. Idempotent — nếu đã bookmark thì chỉ trả về state hiện tại,
  không tăng counter.
  """
  def bookmark_post(user, post_id) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{is_draft: false, deleted_at: nil} <- Repo.get(Post, pid) do
      attrs = %{user_id: user.id, post_id: pid}

      insert_result =
        %Bookmark{}
        |> Bookmark.changeset(attrs)
        |> Repo.insert(
          on_conflict: :nothing,
          conflict_target: [:user_id, :post_id]
        )

      case insert_result do
        {:ok, %Bookmark{id: nil}} ->
          # đã tồn tại — đọc count hiện tại
          {:ok, bookmark_state(pid)}

        {:ok, %Bookmark{}} ->
          {1, _} =
            Repo.update_all(
              from(p in Post, where: p.id == ^pid),
              inc: [bookmarks_count: 1]
            )

          {:ok, bookmark_state(pid)}

        {:error, _} = err ->
          err
      end
    else
      _ -> {:error, :not_found}
    end
  end

  @doc """
  Bỏ bookmark. Idempotent — không lỗi nếu chưa từng bookmark.
  """
  def unbookmark_post(user, post_id) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{} <- Repo.get(Post, pid) do
      {deleted, _} =
        Repo.delete_all(
          from b in Bookmark,
            where: b.user_id == ^user.id and b.post_id == ^pid
        )

      if deleted > 0 do
        Repo.update_all(
          from(p in Post, where: p.id == ^pid and p.bookmarks_count > 0),
          inc: [bookmarks_count: -1]
        )
      end

      {:ok, bookmark_state(pid) |> Map.put(:bookmarked, false)}
    else
      _ -> {:error, :not_found}
    end
  end

  defp bookmark_state(post_id) do
    count =
      Post
      |> where([p], p.id == ^post_id)
      |> select([p], p.bookmarks_count)
      |> Repo.one()
      |> Kernel.||(0)

    %{bookmarked: true, bookmarks_count: count}
  end

  @doc """
  Danh sách bài viết đã bookmark cho user. Cursor-based theo bookmark.id.
  """
  def list_bookmarked_posts(user, opts \\ []) do
    limit = clamp_limit(opts[:limit])
    before_id = opts[:before_id]

    query =
      from b in Bookmark,
        join: p in Post,
        on: p.id == b.post_id,
        where: b.user_id == ^user.id and p.is_draft == false and is_nil(p.deleted_at),
        order_by: [desc: b.id],
        limit: ^limit,
        select: %{post: p, bookmark_id: b.id}

    query = if before_id, do: where(query, [b], b.id < ^before_id), else: query

    rows = Repo.all(query)

    posts =
      rows
      |> Enum.map(& &1.post)
      |> Repo.preload(@post_preloads)

    next_cursor =
      cond do
        length(rows) < limit -> nil
        true -> List.last(rows) |> Map.get(:bookmark_id)
      end

    {posts, next_cursor}
  end

  @doc """
  Batch lookup: trả `%{post_id => true}` cho các post user đã bookmark.
  """
  def bookmarked_map(nil, _post_ids), do: %{}
  def bookmarked_map(_user, []), do: %{}

  def bookmarked_map(user, post_ids) when is_list(post_ids) do
    Bookmark
    |> where([b], b.user_id == ^user.id and b.post_id in ^post_ids)
    |> select([b], b.post_id)
    |> Repo.all()
    |> Enum.into(%{}, &{&1, true})
  end

  # ─── Reposts ──────────────────────────────────────────────────────────────────

  @doc """
  Repost (quote-share) 1 bài. Tạo Post mới với `repost_of_id` trỏ tới bài gốc và caption
  tuỳ chọn. Mỗi user chỉ repost 1 lần / 1 bài gốc (unique constraint).
  """
  def repost_post(user, post_id, attrs \\ %{}) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{is_draft: false, deleted_at: nil, repost_of_id: nil} = original <-
           Repo.get(Post, pid) do
      body = attrs |> Map.get("body", "") |> to_string() |> String.trim()
      now = DateTime.utc_now() |> DateTime.truncate(:second)

      changeset =
        Post.changeset(%Post{}, %{
          "body" => body,
          "user_id" => user.id,
          "repost_of_id" => original.id,
          "published_at" => now
        })

      case Repo.insert(changeset) do
        {:ok, post} ->
          Repo.update_all(
            from(p in Post, where: p.id == ^original.id),
            inc: [reposts_count: 1]
          )

          if original.user_id != user.id do
            Notifications.emit("repost_post", %{
              recipient_id: original.user_id,
              actor_id: user.id,
              target_type: "post",
              target_id: original.id
            })
          end

          {:ok, Repo.preload(post, @post_preloads)}

        {:error, changeset} ->
          {:error, changeset}
      end
    else
      %Post{repost_of_id: id} when not is_nil(id) -> {:error, :cannot_repost_repost}
      _ -> {:error, :not_found}
    end
  end

  @doc """
  Bỏ repost. `post_id` là id của BÀI GỐC (giống bookmark — endpoint lấy id bài gốc).
  Xoá bài repost của user trỏ tới nó. Idempotent.
  """
  def unrepost_post(user, post_id) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{} <- Repo.get(Post, pid) do
      {deleted, _} =
        Repo.delete_all(
          from p in Post,
            where: p.user_id == ^user.id and p.repost_of_id == ^pid
        )

      if deleted > 0 do
        Repo.update_all(
          from(p in Post, where: p.id == ^pid and p.reposts_count > 0),
          inc: [reposts_count: -1]
        )
      end

      {:ok, repost_state(pid, false)}
    else
      _ -> {:error, :not_found}
    end
  end

  defp repost_state(post_id, reposted) do
    count =
      Post
      |> where([p], p.id == ^post_id)
      |> select([p], p.reposts_count)
      |> Repo.one()
      |> Kernel.||(0)

    %{reposted: reposted, reposts_count: count}
  end

  @doc """
  Batch lookup: trả `%{original_post_id => true}` cho các bài user đã repost.
  """
  def reposted_map(nil, _post_ids), do: %{}
  def reposted_map(_user, []), do: %{}

  def reposted_map(user, post_ids) when is_list(post_ids) do
    Post
    |> where([p], p.user_id == ^user.id and p.repost_of_id in ^post_ids)
    |> select([p], p.repost_of_id)
    |> Repo.all()
    |> Enum.into(%{}, &{&1, true})
  end

  # ─── Comments ─────────────────────────────────────────────────────────────────

  @doc """
  Lấy danh sách comment top-level cho 1 post, kèm replies (1 cấp).
  Sort ASC theo inserted_at để đọc thread tự nhiên.
  """
  def list_comments(post_id) do
    with {pid, ""} <- normalize_id(post_id) do
      Comment
      |> where([c], c.post_id == ^pid and is_nil(c.parent_id) and is_nil(c.deleted_at))
      |> order_by([c], asc: c.inserted_at, asc: c.id)
      |> Repo.all()
      |> Repo.preload(
        user: [],
        replies:
          from(r in Comment,
            where: is_nil(r.deleted_at),
            order_by: [asc: r.inserted_at, asc: r.id],
            preload: :user
          )
      )
    else
      _ -> []
    end
  end

  @doc """
  Tạo comment top-level (parent_id = nil) hoặc reply (parent_id != nil, max 1 cấp).
  """
  def create_comment(user, post_id, parent_id, body) do
    with {pid, ""} <- normalize_id(post_id),
         %Post{is_draft: false, deleted_at: nil} = post <- Repo.get(Post, pid),
         {:ok, parent} <- resolve_parent(parent_id, pid) do
      trimmed = body |> to_string() |> String.trim()

      attrs = %{
        "body" => trimmed,
        "user_id" => user.id,
        "post_id" => post.id,
        "parent_id" => parent && parent.id
      }

      result =
        Repo.transaction(fn ->
          case Repo.insert(Comment.changeset(%Comment{}, attrs)) do
            {:ok, comment} ->
              Repo.update_all(from(p in Post, where: p.id == ^post.id), inc: [comments_count: 1])
              Repo.preload(comment, :user)

            {:error, changeset} ->
              Repo.rollback(changeset)
          end
        end)

      case result do
        {:ok, _comment} = ok ->
          emit_comment_notifications(post, parent, user)
          ok

        other ->
          other
      end
    else
      :invalid_parent -> {:error, :invalid_parent}
      _ -> {:error, :not_found}
    end
  end

  defp emit_comment_notifications(%Post{} = post, nil, %{id: user_id})
       when post.user_id != user_id do
    Notifications.emit("comment_post", %{
      recipient_id: post.user_id,
      actor_id: user_id,
      target_type: "post",
      target_id: post.id
    })
  end

  defp emit_comment_notifications(_post, %Comment{} = parent, %{id: user_id})
       when parent.user_id != user_id do
    Notifications.emit("reply_comment", %{
      recipient_id: parent.user_id,
      actor_id: user_id,
      target_type: "comment",
      target_id: parent.id
    })
  end

  defp emit_comment_notifications(_post, _parent, _user), do: :ignored

  defp resolve_parent(nil, _post_id), do: {:ok, nil}

  defp resolve_parent(parent_id, post_id) do
    with {pid, ""} <- normalize_id(parent_id),
         %Comment{deleted_at: nil} = parent <- Repo.get(Comment, pid),
         true <- parent.post_id == post_id,
         true <- is_nil(parent.parent_id) do
      {:ok, parent}
    else
      _ -> :invalid_parent
    end
  end

  @doc """
  Xoá comment (chỉ owner). Cascade FK xoá replies, dọn thủ công likes (polymorphic).
  Trả `{:ok, count_deleted}` với count = 1 + N (replies).
  """
  def delete_comment(user, comment_id) do
    with {cid, ""} <- normalize_id(comment_id),
         %Comment{} = comment <- Repo.get(Comment, cid) do
      cond do
        comment.user_id != user.id ->
          {:error, :forbidden}

        true ->
          Repo.transaction(fn ->
            reply_ids =
              Comment
              |> where([r], r.parent_id == ^comment.id)
              |> select([r], r.id)
              |> Repo.all()

            affected_ids = [comment.id | reply_ids]

            Repo.delete_all(
              from l in Like,
                where: l.likable_type == "comment" and l.likable_id in ^affected_ids
            )

            Repo.delete!(comment)

            Repo.update_all(
              from(p in Post, where: p.id == ^comment.post_id),
              inc: [comments_count: -length(affected_ids)]
            )

            length(affected_ids)
          end)
      end
    else
      _ -> {:error, :not_found}
    end
  end

  defp normalize_id(id) when is_integer(id), do: {id, ""}
  defp normalize_id(id) when is_binary(id), do: Integer.parse(id)

  def list_posts_by_hashtag(name, limit \\ 20) do
    normalized = String.downcase(name)

    Post
    |> join(:inner, [p], ph in "post_hashtags", on: ph.post_id == p.id)
    |> join(:inner, [p, ph], h in Hashtag, on: h.id == ph.hashtag_id)
    |> where([p, ph, h], h.name == ^normalized and p.is_draft == false and is_nil(p.deleted_at))
    |> order_by([p], desc_nulls_last: p.published_at, desc: p.id)
    |> limit(^limit)
    |> Repo.all()
    |> Repo.preload(@post_preloads)
  end

  # ─── Private helpers ──────────────────────────────────────────────────────────

  defp extract_hashtag_names(body) do
    @hashtag_regex
    |> Regex.scan(body, capture: :all_but_first)
    |> List.flatten()
    |> Enum.map(&String.downcase/1)
    |> Enum.filter(&(String.length(&1) <= 50))
    |> Enum.uniq()
  end

  defp find_or_create_all([]), do: []

  defp find_or_create_all(names) do
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    entries =
      Enum.map(names, fn name ->
        %{name: name, posts_count: 0, inserted_at: now, updated_at: now}
      end)

    Repo.insert_all(Hashtag, entries, on_conflict: :nothing, conflict_target: :name)

    Hashtag
    |> where([h], h.name in ^names)
    |> Repo.all()
  end

  defp increment_posts_count(hashtags) do
    ids = Enum.map(hashtags, & &1.id)

    Hashtag
    |> where([h], h.id in ^ids)
    |> Repo.update_all(inc: [posts_count: 1])
  end
end
