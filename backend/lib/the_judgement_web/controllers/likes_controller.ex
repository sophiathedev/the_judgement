defmodule TheJudgementWeb.LikesController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Posts
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def create(conn, %{"id" => post_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, result} <- Posts.like_post(user, post_id) do
      json(conn, result)
    end
  end

  def delete(conn, %{"id" => post_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, result} <- Posts.unlike_post(user, post_id) do
      json(conn, result)
    end
  end

  def comment_create(conn, %{"id" => comment_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, result} <- Posts.like_comment(user, comment_id) do
      json(conn, result)
    end
  end

  def comment_delete(conn, %{"id" => comment_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, result} <- Posts.unlike_comment(user, comment_id) do
      json(conn, result)
    end
  end
end
