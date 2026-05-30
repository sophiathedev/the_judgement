defmodule TheJudgementWeb.PostsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Posts
  alias TheJudgement.Media
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, params) do
    opts =
      [
        limit: parse_int(params["limit"]),
        before_id: parse_int(params["before"])
      ]
      |> Enum.reject(fn {_k, v} -> is_nil(v) end)

    limit = opts[:limit] || Posts.default_page_size()
    posts = Posts.list_posts(opts)

    next_cursor =
      cond do
        length(posts) < limit -> nil
        true -> List.last(posts) |> Map.get(:id)
      end

    render(conn, :index,
      posts: posts,
      current_user: current_user(conn),
      next_cursor: next_cursor
    )
  end

  defp parse_int(nil), do: nil
  defp parse_int(n) when is_integer(n), do: n

  defp parse_int(s) when is_binary(s) do
    case Integer.parse(s) do
      {n, ""} when n >= 0 -> n
      _ -> nil
    end
  end

  def show(conn, %{"id" => id}) do
    with {:ok, post} <- Posts.get_post(id) do
      render(conn, :show, post: post, current_user: current_user(conn))
    end
  end

  def create(conn, %{"post" => post_params}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, post} <- Posts.create_post(user, post_params) do
      conn
      |> put_status(:created)
      |> render(:show, post: post, current_user: user)
    end
  end

  def drafts(conn, _params) do
    user = Guardian.Plug.current_resource(conn)
    posts = Posts.list_drafts(user)
    render(conn, :index, posts: posts, current_user: user)
  end

  def publish(conn, %{"id" => id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, post} <- Posts.publish_draft(user, id) do
      render(conn, :show, post: post, current_user: user)
    end
  end

  def update(conn, %{"id" => id, "post" => post_params}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, post} <- Posts.update_draft(user, id, post_params) do
      render(conn, :show, post: post, current_user: user)
    end
  end

  def delete(conn, %{"id" => id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, _post} <- Posts.delete_post(user, id) do
      send_resp(conn, :no_content, "")
    end
  end

  def upload_media(conn, _params) do
    user = Guardian.Plug.current_resource(conn)
    content_type = conn |> get_req_header("content-type") |> List.first() || ""
    filename = conn |> get_req_header("x-filename") |> List.first() || ""

    if filename == "" do
      {:error, :media_required}
    else
      case Media.stream_upload_for_user(user, conn, filename, content_type) do
        {:ok, media, conn} ->
          conn
          |> put_status(:created)
          |> json(%{
            media: %{
              id: media.id,
              kind: media.kind,
              url: media.url,
              content_type: media.content_type,
              byte_size: media.byte_size
            }
          })

        {:error, _} = err ->
          err
      end
    end
  end

  # current_user từ :maybe_authenticated (assigns) hoặc :authenticated (Guardian)
  defp current_user(conn) do
    case conn.assigns[:current_user] do
      nil -> Guardian.Plug.current_resource(conn)
      user -> user
    end
  end
end
