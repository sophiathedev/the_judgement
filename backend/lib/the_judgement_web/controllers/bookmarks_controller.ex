defmodule TheJudgementWeb.BookmarksController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Posts
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def create(conn, %{"id" => post_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, result} <- Posts.bookmark_post(user, post_id) do
      json(conn, result)
    end
  end

  def delete(conn, %{"id" => post_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, result} <- Posts.unbookmark_post(user, post_id) do
      json(conn, result)
    end
  end

  def index(conn, params) do
    user = Guardian.Plug.current_resource(conn)

    opts =
      [
        limit: parse_int(params["limit"]),
        before_id: parse_int(params["before"])
      ]
      |> Enum.reject(fn {_k, v} -> is_nil(v) end)

    {posts, next_cursor} = Posts.list_bookmarked_posts(user, opts)

    conn
    |> put_view(json: TheJudgementWeb.PostsJSON)
    |> render(:index, posts: posts, current_user: user, next_cursor: next_cursor)
  end

  defp parse_int(nil), do: nil
  defp parse_int(n) when is_integer(n), do: n

  defp parse_int(s) when is_binary(s) do
    case Integer.parse(s) do
      {n, ""} when n >= 0 -> n
      _ -> nil
    end
  end
end
