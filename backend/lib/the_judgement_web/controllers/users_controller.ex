defmodule TheJudgementWeb.UsersController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Accounts
  alias TheJudgement.Auth.Guardian
  alias TheJudgement.Follows
  alias TheJudgement.Posts

  action_fallback TheJudgementWeb.FallbackController

  def suggestions(conn, params) do
    case current_user(conn) do
      nil ->
        {:error, :unauthorized}

      current ->
        limit = parse_limit(params["limit"])
        suggestions = Accounts.list_follow_suggestions(current, limit)
        render(conn, :suggestions, users: suggestions)
    end
  end

  def show(conn, %{"username" => username}) do
    with user when not is_nil(user) <- Accounts.get_user_by_username(username) do
      posts_count = Posts.count_public_posts_by_user(user)
      current = current_user(conn)
      followed_by_me = Follows.following?(current, user)
      is_self = current && current.id == user.id

      render(conn, :show,
        user: user,
        posts_count: posts_count,
        followed_by_me: followed_by_me,
        is_self: is_self
      )
    else
      nil -> {:error, :not_found}
    end
  end

  def posts(conn, %{"username" => username}) do
    with user when not is_nil(user) <- Accounts.get_user_by_username(username) do
      posts = Posts.list_posts_by_user(user)
      render(conn, :posts, posts: posts, current_user: current_user(conn))
    else
      nil -> {:error, :not_found}
    end
  end

  def followers(conn, %{"username" => username}) do
    with user when not is_nil(user) <- Accounts.get_user_by_username(username) do
      rows = Follows.list_followers(user, current_user(conn))
      render(conn, :follow_list, rows: rows, current_user: current_user(conn))
    else
      nil -> {:error, :not_found}
    end
  end

  def following(conn, %{"username" => username}) do
    with user when not is_nil(user) <- Accounts.get_user_by_username(username) do
      rows = Follows.list_following(user, current_user(conn))
      render(conn, :follow_list, rows: rows, current_user: current_user(conn))
    else
      nil -> {:error, :not_found}
    end
  end

  def update_avatar(conn, %{"avatar" => %Plug.Upload{} = upload}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, updated} <- Accounts.update_avatar(user, upload) do
      json(conn, %{avatar_url: updated.avatar_url})
    end
  end

  def update_avatar(_conn, _params), do: {:error, :avatar_required}

  def update_cover(conn, %{"cover" => %Plug.Upload{} = upload}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, updated} <- Accounts.update_cover(user, upload) do
      json(conn, %{cover_url: updated.cover_url})
    end
  end

  def update_cover(_conn, _params), do: {:error, :cover_required}

  # ─── Self / settings ────────────────────────────────────────────────────────

  def me(conn, _params) do
    case current_user(conn) do
      nil -> {:error, :unauthorized}
      user -> render(conn, :me, user: user)
    end
  end

  def update_email(conn, params) do
    user = Guardian.Plug.current_resource(conn)
    attrs = take_email_attrs(params)

    with {:ok, updated} <- Accounts.update_email(user, attrs) do
      render(conn, :me, user: updated)
    end
  end

  def update_password(conn, params) do
    user = Guardian.Plug.current_resource(conn)
    current = params["current_password"]
    new_attrs = take_password_attrs(params)

    with {:ok, _updated} <- Accounts.change_password(user, current, new_attrs) do
      json(conn, %{detail: "Đã đổi mật khẩu."})
    end
  end

  def update_privacy(conn, params) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, updated} <- Accounts.update_privacy(user, take_privacy_attrs(params)) do
      render(conn, :me, user: updated)
    end
  end

  defp take_email_attrs(%{"user" => %{} = u}), do: Map.take(u, ["email"])
  defp take_email_attrs(params), do: Map.take(params, ["email"])

  defp take_password_attrs(%{"user" => %{} = u}),
    do: Map.take(u, ["password", "password_confirmation"])

  defp take_password_attrs(params),
    do: Map.take(params, ["password", "password_confirmation"])

  defp take_privacy_attrs(%{"user" => %{} = u}), do: Map.take(u, ["private"])
  defp take_privacy_attrs(params), do: Map.take(params, ["private"])

  defp current_user(conn) do
    case conn.assigns[:current_user] do
      nil -> Guardian.Plug.current_resource(conn)
      user -> user
    end
  end

  defp parse_limit(nil), do: 3

  defp parse_limit(value) do
    case Integer.parse(value) do
      {limit, ""} when limit > 0 -> min(limit, 10)
      _ -> 3
    end
  end
end
