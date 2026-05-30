defmodule TheJudgementWeb.CommentsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Posts
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, %{"post_id" => post_id}) do
    comments = Posts.list_comments(post_id)
    render(conn, :index, comments: comments, current_user: conn.assigns[:current_user])
  end

  def create(conn, %{"post_id" => post_id, "comment" => params}) do
    user = Guardian.Plug.current_resource(conn)
    body = Map.get(params, "body", "")
    parent_id = Map.get(params, "parent_id")

    with {:ok, comment} <- Posts.create_comment(user, post_id, parent_id, body) do
      conn
      |> put_status(:created)
      |> render(:show, comment: comment, current_user: user)
    end
  end

  def delete(conn, %{"id" => id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, _count} <- Posts.delete_comment(user, id) do
      send_resp(conn, :no_content, "")
    end
  end
end
