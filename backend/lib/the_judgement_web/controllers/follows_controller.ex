defmodule TheJudgementWeb.FollowsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Accounts
  alias TheJudgement.Auth.Guardian
  alias TheJudgement.Follows

  action_fallback TheJudgementWeb.FallbackController

  def create(conn, %{"username" => username}) do
    current = Guardian.Plug.current_resource(conn)

    with %_{} = target <- Accounts.get_user_by_username(username) || :not_found,
         {:ok, _follow} <- Follows.follow(current, target) do
      followed = Accounts.get_user(target.id)

      conn
      |> put_status(:created)
      |> json(%{
        following: true,
        followers_count: followed.followers_count
      })
    else
      :not_found -> {:error, :not_found}
      {:error, :forbidden} -> {:error, :forbidden}
      {:error, :already_following} -> {:error, :already_following}
      {:error, other} -> {:error, other}
    end
  end

  def delete(conn, %{"username" => username}) do
    current = Guardian.Plug.current_resource(conn)

    with %_{} = target <- Accounts.get_user_by_username(username) || :not_found,
         {:ok, :unfollowed} <- Follows.unfollow(current, target) do
      followed = Accounts.get_user(target.id)

      json(conn, %{
        following: false,
        followers_count: followed.followers_count
      })
    else
      :not_found -> {:error, :not_found}
      {:error, :forbidden} -> {:error, :forbidden}
      {:error, :not_following} -> {:error, :not_following}
      {:error, other} -> {:error, other}
    end
  end
end
