defmodule TheJudgement.Messages.MessageMedia do
  use Ecto.Schema
  import Ecto.Changeset

  schema "message_media" do
    field :kind, :string
    field :url, :string
    field :content_type, :string
    field :byte_size, :integer
    field :position, :integer, default: 0

    belongs_to :message, TheJudgement.Messages.Message
    belongs_to :user, TheJudgement.Accounts.User

    timestamps(type: :utc_datetime)
  end

  def changeset(media, attrs) do
    media
    |> cast(attrs, [:kind, :url, :content_type, :byte_size, :position, :message_id, :user_id])
    |> validate_required([:kind, :url, :content_type, :byte_size, :user_id])
    |> validate_inclusion(:kind, ["image", "video"])
  end
end
