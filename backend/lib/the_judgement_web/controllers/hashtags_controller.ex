defmodule TheJudgementWeb.HashtagsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Posts

  action_fallback TheJudgementWeb.FallbackController

  def trending(conn, _params) do
    hashtags = Posts.list_trending_hashtags()
    render(conn, :trending, hashtags: hashtags)
  end

  def search(conn, %{"q" => prefix} = params) when byte_size(prefix) > 0 do
    hashtags = Posts.search_hashtags(prefix, parse_limit(params["limit"]))
    render(conn, :search, hashtags: hashtags)
  end

  def search(conn, _params) do
    render(conn, :search, hashtags: [])
  end

  defp parse_limit(nil), do: 5

  defp parse_limit(value) when is_binary(value) do
    case Integer.parse(value) do
      {n, _} -> min(max(n, 1), 50)
      :error -> 5
    end
  end

  defp parse_limit(_), do: 5

  def posts(conn, %{"name" => name}) do
    posts = Posts.list_posts_by_hashtag(name)
    render(conn, :posts, posts: posts, current_user: conn.assigns[:current_user])
  end
end
