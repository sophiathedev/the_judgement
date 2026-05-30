defmodule TheJudgement.Auth.MaybeAuthenticate do
  @moduledoc """
  Plug optional-auth: gán `conn.assigns.current_user` nếu có Bearer token hợp lệ,
  không trả 401 khi thiếu/sai. Dùng cho các route public có thông tin cá nhân hoá
  (vd: liked_by_me trong list posts).
  """
  import Plug.Conn

  alias TheJudgement.Auth.Guardian
  alias TheJudgement.Accounts.User

  def init(opts), do: opts

  def call(conn, _opts) do
    user =
      with ["Bearer " <> token | _] <- get_req_header(conn, "authorization"),
           {:ok, %User{} = user, _claims} <- Guardian.resource_from_token(token),
           false <- User.banned?(user) do
        user
      else
        _ -> nil
      end

    assign(conn, :current_user, user)
  end
end
