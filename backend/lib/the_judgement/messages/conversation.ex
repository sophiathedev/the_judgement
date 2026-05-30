defmodule TheJudgement.Messages.Conversation do
  use Ecto.Schema
  import Ecto.Changeset

  schema "conversations" do
    field :last_message_id, :integer
    field :last_message_at, :utc_datetime_usec
    field :last_message_preview, :string
    field :unread_a, :integer, default: 0
    field :unread_b, :integer, default: 0

    belongs_to :user_a, TheJudgement.Accounts.User
    belongs_to :user_b, TheJudgement.Accounts.User

    timestamps(type: :utc_datetime_usec)
  end

  def changeset(conv, attrs) do
    conv
    |> cast(attrs, [:user_a_id, :user_b_id])
    |> validate_required([:user_a_id, :user_b_id])
    |> validate_pair_order()
    |> unique_constraint([:user_a_id, :user_b_id])
  end

  defp validate_pair_order(changeset) do
    a = get_field(changeset, :user_a_id)
    b = get_field(changeset, :user_b_id)

    cond do
      a && b && a == b ->
        add_error(changeset, :user_b_id, "không thể nhắn tin cho chính mình")

      a && b && a >= b ->
        add_error(changeset, :user_a_id, "thứ tự không hợp lệ")

      true ->
        changeset
    end
  end
end
