defmodule TheJudgementWeb.CommentsJSON do
  alias TheJudgement.Posts.LikeCache

  def index(%{comments: comments} = assigns) do
    current_user = Map.get(assigns, :current_user)

    # Gom tất cả comment ids (top-level + replies) để truy vấn liked_map 1 lần
    all_ids =
      Enum.flat_map(comments, fn c ->
        [c.id | reply_ids(c.replies)]
      end)

    liked_map =
      case current_user do
        nil -> %{}
        u -> LikeCache.liked_map(u.id, :comment, all_ids)
      end

    %{comments: Enum.map(comments, &top_level(&1, liked_map))}
  end

  def show(%{comment: comment} = assigns) do
    current_user = Map.get(assigns, :current_user)
    liked_map = liked_map_for(current_user, [comment.id])
    %{comment: leaf(comment, liked_map)}
  end

  defp top_level(comment, liked_map) do
    base = leaf(comment, liked_map)
    Map.put(base, :replies, Enum.map(reply_list(comment.replies), &leaf(&1, liked_map)))
  end

  defp leaf(comment, liked_map) do
    %{
      id: comment.id,
      body: comment.body,
      parent_id: comment.parent_id,
      user: %{
        id: comment.user.id,
        username: comment.user.username,
        avatar_url: comment.user.avatar_url
      },
      inserted_at: comment.inserted_at,
      likes_count: LikeCache.count_for(comment),
      liked_by_me: Map.get(liked_map, comment.id, false)
    }
  end

  defp reply_list(%Ecto.Association.NotLoaded{}), do: []
  defp reply_list(replies) when is_list(replies), do: replies

  defp reply_ids(%Ecto.Association.NotLoaded{}), do: []
  defp reply_ids(replies) when is_list(replies), do: Enum.map(replies, & &1.id)

  defp liked_map_for(nil, _ids), do: %{}
  defp liked_map_for(user, ids), do: LikeCache.liked_map(user.id, :comment, ids)
end
