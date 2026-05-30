defmodule TheJudgementWeb.HashtagsJSON do
  alias TheJudgement.Posts.LikeCache
  alias TheJudgement.Polls
  alias TheJudgementWeb.PollsJSON

  def trending(%{hashtags: hashtags}) do
    %{hashtags: Enum.map(hashtags, &hashtag/1)}
  end

  def search(%{hashtags: hashtags}) do
    %{hashtags: Enum.map(hashtags, &hashtag/1)}
  end

  def posts(%{posts: posts} = assigns) do
    current_user = Map.get(assigns, :current_user)
    post_ids = Enum.map(posts, & &1.id)

    liked_map =
      case current_user do
        nil -> %{}
        u -> LikeCache.liked_map(u.id, :post, post_ids)
      end

    my_votes = collect_my_votes(current_user, posts)

    %{posts: Enum.map(posts, &post(&1, liked_map, my_votes, current_user))}
  end

  defp hashtag(h) do
    %{name: h.name, posts_count: h.posts_count}
  end

  defp post(post, liked_map, my_votes, current_user) do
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
      published_at: post.published_at,
      user: %{id: post.user.id, username: post.user.username},
      inserted_at: post.inserted_at,
      hashtags: Enum.map(post.hashtags, &%{name: &1.name}),
      likes_count: LikeCache.count_for(post),
      liked_by_me: Map.get(liked_map, post.id, false),
      comments_count: post.comments_count,
      poll: poll_payload
    }
  end

  defp collect_my_votes(nil, _posts), do: %{}

  defp collect_my_votes(user, posts) do
    poll_ids =
      posts
      |> Enum.map(& &1.poll)
      |> Enum.reject(fn
        nil -> true
        %Ecto.Association.NotLoaded{} -> true
        _ -> false
      end)
      |> Enum.map(& &1.id)

    Polls.my_votes(user, poll_ids)
  end
end
