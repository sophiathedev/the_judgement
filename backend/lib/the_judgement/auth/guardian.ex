defmodule TheJudgement.Auth.Guardian do
  use Guardian, otp_app: :the_judgement

  alias TheJudgement.Accounts
  alias TheJudgement.Accounts.User

  def subject_for_token(%{id: id}, _claims), do: {:ok, to_string(id)}
  def subject_for_token(_, _), do: {:error, :invalid_resource}

  def resource_from_claims(%{"sub" => id}) do
    case Accounts.get_user(id) do
      nil ->
        {:error, :resource_not_found}

      %User{} = user ->
        if User.banned?(user), do: {:error, :banned}, else: {:ok, user}
    end
  end
end
