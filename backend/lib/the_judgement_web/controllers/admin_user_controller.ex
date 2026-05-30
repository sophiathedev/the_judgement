defmodule TheJudgementWeb.AdminUserController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Admin
  alias TheJudgement.Accounts.User
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, params) do
    users = Admin.list_users(params)
    json(conn, %{data: Enum.map(users, &serialize/1)})
  end

  def show(conn, %{"id" => id}) do
    case Admin.get_user(id) do
      nil -> {:error, :not_found}
      %User{} = user -> json(conn, %{data: serialize(user, detail: true)})
    end
  end

  def ban(conn, %{"id" => id} = params) do
    actor = Guardian.Plug.current_resource(conn)
    reason = params["reason"]

    case Admin.get_user(id) do
      nil ->
        {:error, :not_found}

      %User{} = user ->
        case Admin.ban_user(user, actor, reason) do
          {:ok, banned} ->
            json(conn, %{data: serialize(banned, detail: true)})

          {:error, :cannot_ban_self} ->
            conn
            |> put_status(:unprocessable_entity)
            |> json(%{detail: "Không thể tự khoá tài khoản của chính mình."})

          {:error, :cannot_ban_superuser} ->
            conn
            |> put_status(:unprocessable_entity)
            |> json(%{detail: "Không thể khoá superuser."})

          {:error, %Ecto.Changeset{} = cs} ->
            {:error, cs}
        end
    end
  end

  def unban(conn, %{"id" => id}) do
    case Admin.get_user(id) do
      nil ->
        {:error, :not_found}

      %User{} = user ->
        with {:ok, updated} <- Admin.unban_user(user) do
          json(conn, %{data: serialize(updated, detail: true)})
        end
    end
  end

  def update_role(conn, %{"id" => id} = params) do
    actor = Guardian.Plug.current_resource(conn)
    new_role = params["role"]

    case Admin.get_user(id) do
      nil ->
        {:error, :not_found}

      %User{} = user ->
        case Admin.update_user_role(user, actor, new_role) do
          {:ok, updated} ->
            json(conn, %{data: serialize(updated, detail: true)})

          {:error, :invalid_role} ->
            conn
            |> put_status(:unprocessable_entity)
            |> json(%{detail: "Role không hợp lệ (chỉ chấp nhận user/admin/superuser)."})

          {:error, :last_superuser} ->
            conn
            |> put_status(:unprocessable_entity)
            |> json(%{detail: "Không thể hạ role superuser cuối cùng."})

          {:error, %Ecto.Changeset{} = cs} ->
            {:error, cs}
        end
    end
  end

  defp serialize(%User{} = u, opts \\ []) do
    base = %{
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      avatar_url: u.avatar_url,
      private: u.private,
      banned_at: u.banned_at,
      followers_count: u.followers_count,
      following_count: u.following_count,
      inserted_at: u.inserted_at
    }

    if Keyword.get(opts, :detail, false) do
      Map.merge(base, %{
        cover_url: u.cover_url,
        banned_reason: u.banned_reason,
        updated_at: u.updated_at
      })
    else
      base
    end
  end
end
