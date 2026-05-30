defmodule TheJudgement.Messages.Message do
  use Ecto.Schema
  import Ecto.Changeset

  schema "messages" do
    field :body, :string

    belongs_to :conversation, TheJudgement.Messages.Conversation
    belongs_to :sender, TheJudgement.Accounts.User
    has_many :media, TheJudgement.Messages.MessageMedia, preload_order: [asc: :position, asc: :id]

    timestamps(type: :utc_datetime_usec)
  end

  def changeset(msg, attrs) do
    msg
    |> cast(attrs, [:conversation_id, :sender_id, :body])
    |> validate_required([:conversation_id, :sender_id])
    |> update_change(:body, &normalize_body/1)
    |> validate_length(:body, max: 4000, too_long: "không được vượt quá 4000 ký tự")
  end

  defp normalize_body(nil), do: ""
  defp normalize_body(b) when is_binary(b), do: String.trim(b)
  defp normalize_body(_), do: ""
end
