defmodule TheJudgementWeb.SearchController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Accounts
  alias TheJudgement.Auth.Guardian
  alias TheJudgement.Posts

  action_fallback TheJudgementWeb.FallbackController

  def top(conn, params) do
    q = Map.get(params, "q", "")
    user = current_user(conn)
    posts = Posts.search_posts(q, limit: 5)
    users = Accounts.search_users(q, user, limit: 5)
    hashtags = Posts.search_hashtags(q, 5)

    render(conn, :top,
      posts: posts,
      users: users,
      hashtags: hashtags,
      current_user: user
    )
  end

  def posts(conn, params) do
    q = Map.get(params, "q", "")
    user = current_user(conn)
    posts = Posts.search_posts(q, limit: parse_limit(params["limit"]))
    render(conn, :posts, posts: posts, current_user: user)
  end

  def users(conn, params) do
    q = Map.get(params, "q", "")
    viewer = current_user(conn)
    users = Accounts.search_users(q, viewer, limit: parse_limit(params["limit"]))
    render(conn, :users, users: users)
  end

  defp current_user(conn) do
    case conn.assigns[:current_user] do
      nil -> Guardian.Plug.current_resource(conn)
      user -> user
    end
  end

  defp parse_limit(nil), do: 30

  defp parse_limit(value) when is_binary(value) do
    case Integer.parse(value) do
      {n, _} -> min(max(n, 1), 50)
      :error -> 30
    end
  end

  defp parse_limit(_), do: 30
end
