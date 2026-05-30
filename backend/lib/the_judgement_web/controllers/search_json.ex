defmodule TheJudgementWeb.SearchJSON do
  alias TheJudgementWeb.PostsJSON

  def top(%{
        posts: posts,
        users: users,
        hashtags: hashtags,
        current_user: cu
      }) do
    %{posts: posts_payload} = PostsJSON.index(%{posts: posts, current_user: cu, next_cursor: nil})

    %{
      posts: posts_payload,
      users: Enum.map(users, &user_row/1),
      hashtags: Enum.map(hashtags, &%{name: &1.name, posts_count: &1.posts_count})
    }
  end

  def posts(%{posts: posts, current_user: cu}) do
    %{posts: payload} = PostsJSON.index(%{posts: posts, current_user: cu, next_cursor: nil})
    %{posts: payload}
  end

  def users(%{users: users}), do: %{users: Enum.map(users, &user_row/1)}

  defp user_row(%{user: u, followed_by_me: f}) do
    %{
      id: u.id,
      username: u.username,
      avatar_url: u.avatar_url,
      followers_count: u.followers_count,
      following_count: u.following_count,
      followed_by_me: f
    }
  end
end
