defmodule TheJudgementWeb.AuthController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Accounts
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def register(conn, params) do
    with {:ok, user} <- Accounts.register_user(params),
         {:ok, access, _} <-
           Guardian.encode_and_sign(user, %{}, token_type: "access", ttl: {60, :minute}),
         {:ok, refresh, _} <-
           Guardian.encode_and_sign(user, %{}, token_type: "refresh", ttl: {7, :day}) do
      conn
      |> put_status(:created)
      |> render(:register, user: user, access: access, refresh: refresh)
    end
  end

  def login(conn, %{"login" => login, "password" => password}) do
    with {:ok, user} <- Accounts.authenticate_user(login, password),
         {:ok, access, _} <-
           Guardian.encode_and_sign(user, %{}, token_type: "access", ttl: {60, :minute}),
         {:ok, refresh, _} <-
           Guardian.encode_and_sign(user, %{}, token_type: "refresh", ttl: {7, :day}) do
      render(conn, :login, user: user, access: access, refresh: refresh)
    end
  end

  def token_refresh(conn, %{"refresh" => token}) do
    with {:ok, claims} <- Guardian.decode_and_verify(token, %{"typ" => "refresh"}),
         {:ok, user} <- Guardian.resource_from_claims(claims),
         {:ok, access, _} <-
           Guardian.encode_and_sign(user, %{}, token_type: "access", ttl: {60, :minute}) do
      render(conn, :token_refresh, access: access)
    else
      _ ->
        conn
        |> put_status(:unauthorized)
        |> json(%{detail: "Token không hợp lệ hoặc đã hết hạn.", code: "token_not_valid"})
    end
  end
end
