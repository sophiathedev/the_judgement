defmodule TheJudgementWeb.AuthJSON do
  defp user_with_tokens(user, access, refresh) do
    %{
      id: user.id,
      username: user.username,
      email: user.email,
      date_joined: user.inserted_at,
      avatar_url: user.avatar_url,
      role: user.role,
      access: access,
      refresh: refresh
    }
  end

  def register(%{user: user, access: access, refresh: refresh}),
    do: user_with_tokens(user, access, refresh)

  def login(%{user: user, access: access, refresh: refresh}),
    do: user_with_tokens(user, access, refresh)

  def token_refresh(%{access: access}), do: %{access: access}
end
