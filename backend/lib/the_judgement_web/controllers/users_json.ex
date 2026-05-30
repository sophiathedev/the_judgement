defmodule TheJudgementWeb.UsersJSON do
  alias TheJudgementWeb.PostsJSON

  def show(%{
        user: user,
        posts_count: posts_count,
        followed_by_me: followed_by_me,
        is_self: is_self
      }) do
    %{
      user: %{
        id: user.id,
        username: user.username,
        date_joined: user.inserted_at,
        posts_count: posts_count,
        followers_count: user.followers_count,
        following_count: user.following_count,
        followed_by_me: followed_by_me,
        is_self: is_self,
        avatar_url: user.avatar_url,
        cover_url: user.cover_url,
        private: user.private
      }
    }
  end

  def me(%{user: user}) do
    %{
      user: %{
        id: user.id,
        username: user.username,
        email: user.email,
        date_joined: user.inserted_at,
        avatar_url: user.avatar_url,
        cover_url: user.cover_url,
        followers_count: user.followers_count,
        following_count: user.following_count,
        private: user.private,
        role: user.role
      }
    }
  end

  def posts(assigns), do: PostsJSON.index(assigns)

  def follow_list(%{rows: rows, current_user: cu}) do
    %{users: Enum.map(rows, &follow_list_item(&1, cu))}
  end

  defp follow_list_item(%{user: user, followed_by_me: followed}, cu) do
    %{
      id: user.id,
      username: user.username,
      avatar_url: user.avatar_url,
      followers_count: user.followers_count,
      followed_by_me: followed,
      is_self: cu && cu.id == user.id
    }
  end

  def suggestions(%{users: users}) do
    %{users: Enum.map(users, &suggestion/1)}
  end

  defp suggestion(%{
         user: user,
         mutual_count: mutual_count,
         shared_hashtags_count: shared_hashtags_count
       }) do
    %{
      id: user.id,
      username: user.username,
      avatar_url: user.avatar_url,
      followers_count: user.followers_count,
      following_count: user.following_count,
      followed_by_me: false,
      reason: suggestion_reason(mutual_count, shared_hashtags_count, user.followers_count)
    }
  end

  defp suggestion_reason(mutual_count, _shared_hashtags_count, _followers_count)
       when mutual_count > 0 do
    "#{mutual_count} người bạn theo dõi cũng theo dõi"
  end

  defp suggestion_reason(_mutual_count, shared_hashtags_count, _followers_count)
       when shared_hashtags_count > 0 do
    "Có chủ đề quan tâm giống bạn"
  end

  defp suggestion_reason(_mutual_count, _shared_hashtags_count, followers_count)
       when followers_count > 0 do
    "#{followers_count} người theo dõi"
  end

  defp suggestion_reason(_mutual_count, _shared_hashtags_count, _followers_count) do
    "Người dùng mới trong cộng đồng"
  end
end
