defmodule TheJudgementWeb.PostsJSON do
  alias TheJudgement.Posts
  alias TheJudgement.Posts.LikeCache
  alias TheJudgement.Polls
  alias TheJudgementWeb.PollsJSON

  def index(%{posts: posts} = assigns) do
    current_user = Map.get(assigns, :current_user)
    next_cursor = Map.get(assigns, :next_cursor)
    post_ids = Enum.map(posts, & &1.id)
    # Gồm cả id bài gốc để render `liked_by_me`/`bookmarked_by_me`/`reposted_by_me`
    # cho card lồng (preview bài gốc trong repost).
    original_ids =
      posts
      |> Enum.map(& &1.repost_of_id)
      |> Enum.reject(&is_nil/1)

    all_ids = Enum.uniq(post_ids ++ original_ids)

    liked_map = liked_map(current_user, all_ids)
    bookmarked_map = Posts.bookmarked_map(current_user, all_ids)
    reposted_map = Posts.reposted_map(current_user, all_ids)
    my_votes = collect_my_votes(current_user, posts)

    %{
      posts:
        Enum.map(
          posts,
          &post(&1, liked_map, bookmarked_map, reposted_map, my_votes, current_user)
        ),
      next_cursor: next_cursor
    }
  end

  def show(%{post: post} = assigns) do
    current_user = Map.get(assigns, :current_user)
    ids = Enum.uniq([post.id | List.wrap(post.repost_of_id)])
    liked_map = liked_map(current_user, ids)
    bookmarked_map = Posts.bookmarked_map(current_user, ids)
    reposted_map = Posts.reposted_map(current_user, ids)
    my_votes = collect_my_votes(current_user, [post])

    %{post: post(post, liked_map, bookmarked_map, reposted_map, my_votes, current_user)}
  end

  @doc """
  Render gọn 1 post cho response không phải index/show (vd: trả về sau khi tạo repost).
  Tự fetch các map.
  """
  def show_one(post, current_user) do
    ids = Enum.uniq([post.id | List.wrap(post.repost_of_id)])
    liked_map = liked_map(current_user, ids)
    bookmarked_map = Posts.bookmarked_map(current_user, ids)
    reposted_map = Posts.reposted_map(current_user, ids)
    my_votes = collect_my_votes(current_user, [post])

    post(post, liked_map, bookmarked_map, reposted_map, my_votes, current_user)
  end

  defp post(post, liked_map, bookmarked_map, reposted_map, my_votes, current_user) do
    poll_payload =
      case post.poll do
        nil ->
          nil

        %Ecto.Association.NotLoaded{} ->
          nil

        poll ->
          is_author = current_user != nil and current_user.id == post.user_id
          mv = Map.get(my_votes, poll.id)
          PollsJSON.serialize(poll, current_user, mv, is_author)
      end

    %{
      id: post.id,
      body: post.body,
      is_draft: post.is_draft,
      published_at: post.published_at,
      user: %{
        id: post.user.id,
        username: post.user.username,
        avatar_url: post.user.avatar_url
      },
      inserted_at: post.inserted_at,
      hashtags: serialize_hashtags(post.hashtags),
      media: serialize_media(post.media),
      likes_count: LikeCache.count_for(post),
      liked_by_me: Map.get(liked_map, post.id, false),
      bookmarks_count: post.bookmarks_count,
      bookmarked_by_me: Map.get(bookmarked_map, post.id, false),
      reposts_count: post.reposts_count,
      reposted_by_me: Map.get(reposted_map, post.id, false),
      comments_count: post.comments_count,
      poll: poll_payload,
      repost_of: serialize_repost_of(post.repost_of, liked_map, bookmarked_map, reposted_map, my_votes, current_user)
    }
  end

  # `repost_of` chỉ render 1 cấp (không lồng tiếp `repost_of` của bài gốc) để tránh đệ quy.
  defp serialize_repost_of(nil, _, _, _, _, _), do: nil
  defp serialize_repost_of(%Ecto.Association.NotLoaded{}, _, _, _, _, _), do: nil

  defp serialize_repost_of(original, liked_map, bookmarked_map, reposted_map, my_votes, current_user) do
    poll_payload =
      case original.poll do
        nil -> nil
        %Ecto.Association.NotLoaded{} -> nil
        poll ->
          is_author = current_user != nil and current_user.id == original.user_id
          mv = Map.get(my_votes, poll.id)
          PollsJSON.serialize(poll, current_user, mv, is_author)
      end

    %{
      id: original.id,
      body: original.body,
      is_draft: original.is_draft,
      published_at: original.published_at,
      user: %{
        id: original.user.id,
        username: original.user.username,
        avatar_url: original.user.avatar_url
      },
      inserted_at: original.inserted_at,
      hashtags: serialize_hashtags(original.hashtags),
      media: serialize_media(original.media),
      likes_count: LikeCache.count_for(original),
      liked_by_me: Map.get(liked_map, original.id, false),
      bookmarks_count: original.bookmarks_count,
      bookmarked_by_me: Map.get(bookmarked_map, original.id, false),
      reposts_count: original.reposts_count,
      reposted_by_me: Map.get(reposted_map, original.id, false),
      comments_count: original.comments_count,
      poll: poll_payload,
      repost_of: nil
    }
  end

  defp serialize_hashtags(%Ecto.Association.NotLoaded{}), do: []
  defp serialize_hashtags(hashtags), do: Enum.map(hashtags, &%{name: &1.name})

  defp serialize_media(%Ecto.Association.NotLoaded{}), do: []

  defp serialize_media(media) do
    media
    |> Enum.sort_by(&{&1.position, &1.id})
    |> Enum.map(&%{id: &1.id, kind: &1.kind, url: &1.url, content_type: &1.content_type})
  end

  defp liked_map(nil, _post_ids), do: %{}
  defp liked_map(user, post_ids), do: LikeCache.liked_map(user.id, :post, post_ids)

  # Batch fetch my_vote_option_id cho mọi poll trong list (cả bài gốc và bài repost)
  defp collect_my_votes(nil, _posts), do: %{}

  defp collect_my_votes(user, posts) do
    poll_ids =
      posts
      |> Enum.flat_map(fn p ->
        [p.poll, p.repost_of && extract_poll(p.repost_of)]
      end)
      |> Enum.reject(fn
        nil -> true
        %Ecto.Association.NotLoaded{} -> true
        _ -> false
      end)
      |> Enum.map(& &1.id)
      |> Enum.uniq()

    Polls.my_votes(user, poll_ids)
  end

  defp extract_poll(%{poll: poll}), do: poll
  defp extract_poll(_), do: nil
end
