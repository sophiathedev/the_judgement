defmodule TheJudgementWeb.AdminPostController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Admin
  alias TheJudgement.Posts.Post
  alias TheJudgement.Accounts.User
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, params) do
    posts = Admin.list_posts(params)
    json(conn, %{data: Enum.map(posts, &serialize/1)})
  end

  def delete(conn, %{"id" => id} = params) do
    actor = Guardian.Plug.current_resource(conn)
    reason = params["reason"]

    try do
      post = Admin.get_post!(id)

      if not is_nil(post.deleted_at) do
        conn
        |> put_status(:unprocessable_entity)
        |> json(%{detail: "Bài viết đã bị ẩn/xoá trước đó."})
      else
        with {:ok, updated} <- Admin.soft_delete_post(post, actor, reason) do
          json(conn, %{data: serialize(updated)})
        end
      end
    rescue
      Ecto.NoResultsError -> {:error, :not_found}
    end
  end

  def restore(conn, %{"id" => id}) do
    try do
      post = Admin.get_post!(id)

      with {:ok, updated} <- Admin.restore_post(post) do
        json(conn, %{data: serialize(updated)})
      end
    rescue
      Ecto.NoResultsError -> {:error, :not_found}
    end
  end

  defp serialize(%Post{} = p) do
    %{
      id: p.id,
      body: p.body,
      is_draft: p.is_draft,
      published_at: p.published_at,
      deleted_at: p.deleted_at,
      deleted_reason: p.deleted_reason,
      deleted_by_id: p.deleted_by_id,
      user_id: p.user_id,
      repost_of_id: p.repost_of_id,
      likes_count: p.likes_count,
      comments_count: p.comments_count,
      reposts_count: p.reposts_count,
      inserted_at: p.inserted_at,
      user: serialize_user(Map.get(p, :user))
    }
  end

  defp serialize_user(%User{} = u),
    do: %{id: u.id, username: u.username, avatar_url: u.avatar_url}

  defp serialize_user(_), do: nil
end
