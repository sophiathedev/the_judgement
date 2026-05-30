defmodule TheJudgementWeb.RepostsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Posts
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def create(conn, %{"id" => post_id} = params) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, post} <- Posts.repost_post(user, post_id, params) do
      json(conn, %{
        reposted: true,
        reposts_count: (post.repost_of && post.repost_of.reposts_count) || 0,
        post: TheJudgementWeb.PostsJSON.show_one(post, user)
      })
    end
  end

  def delete(conn, %{"id" => post_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, state} <- Posts.unrepost_post(user, post_id) do
      json(conn, state)
    end
  end
end
