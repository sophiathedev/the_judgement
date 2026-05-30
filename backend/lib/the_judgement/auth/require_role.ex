defmodule TheJudgement.Auth.RequireRole do
  @moduledoc """
  Plug kiểm tra role của user hiện tại (đã đi qua Guardian pipeline).
  Trả 403 JSON tiếng Việt nếu thiếu quyền.

  Cách dùng trong router:

      plug TheJudgement.Auth.RequireRole, [:admin, :superuser]
  """
  import Plug.Conn

  alias TheJudgement.Auth.Guardian
  alias TheJudgement.Accounts.User

  def init(roles) when is_list(roles) and roles != [], do: roles
  def init(role) when is_atom(role), do: [role]

  def call(conn, allowed_roles) do
    case Guardian.Plug.current_resource(conn) do
      %User{role: role} = user ->
        cond do
          User.banned?(user) -> halt_resp(conn, 403, "Tài khoản đã bị khoá.")
          role in allowed_roles -> conn
          true -> halt_resp(conn, 403, "Bạn không có quyền truy cập.")
        end

      _ ->
        halt_resp(conn, 401, "Yêu cầu xác thực.")
    end
  end

  defp halt_resp(conn, status, detail) do
    conn
    |> put_resp_content_type("application/json")
    |> send_resp(status, Jason.encode!(%{detail: detail}))
    |> halt()
  end
end
