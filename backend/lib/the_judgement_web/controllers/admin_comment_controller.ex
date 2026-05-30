defmodule TheJudgementWeb.AdminCommentController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Admin
  alias TheJudgement.Posts.Comment
  alias TheJudgement.Accounts.User
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, params) do
    comments = Admin.list_comments(params)
    json(conn, %{data: Enum.map(comments, &serialize/1)})
  end

  def delete(conn, %{"id" => id} = params) do
    actor = Guardian.Plug.current_resource(conn)
    reason = params["reason"]

    try do
      comment = Admin.get_comment!(id)

      if not is_nil(comment.deleted_at) do
        conn
        |> put_status(:unprocessable_entity)
        |> json(%{detail: "Bình luận đã bị xoá trước đó."})
      else
        with {:ok, updated} <- Admin.soft_delete_comment(comment, actor, reason) do
          json(conn, %{data: serialize(updated)})
        end
      end
    rescue
      Ecto.NoResultsError -> {:error, :not_found}
    end
  end

  def restore(conn, %{"id" => id}) do
    try do
      comment = Admin.get_comment!(id)

      with {:ok, updated} <- Admin.restore_comment(comment) do
        json(conn, %{data: serialize(updated)})
      end
    rescue
      Ecto.NoResultsError -> {:error, :not_found}
    end
  end

  defp serialize(%Comment{} = c) do
    %{
      id: c.id,
      body: c.body,
      post_id: c.post_id,
      parent_id: c.parent_id,
      user_id: c.user_id,
      deleted_at: c.deleted_at,
      deleted_reason: c.deleted_reason,
      deleted_by_id: c.deleted_by_id,
      likes_count: c.likes_count,
      inserted_at: c.inserted_at,
      user: serialize_user(Map.get(c, :user))
    }
  end

  defp serialize_user(%User{} = u),
    do: %{id: u.id, username: u.username, avatar_url: u.avatar_url}

  defp serialize_user(_), do: nil
end
