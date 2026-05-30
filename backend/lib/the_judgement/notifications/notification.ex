defmodule TheJudgement.Notifications.Notification do
  use Ecto.Schema
  import Ecto.Changeset

  @types ~w(like_post comment_post like_comment reply_comment follow repost_post)
  @target_types ~w(post comment user)

  schema "notifications" do
    field :type, :string
    field :target_type, :string
    field :target_id, :integer
    field :actor_ids, {:array, :integer}, default: []
    field :actors_count, :integer, default: 0
    field :last_event_at, :utc_datetime_usec
    field :is_read, :boolean, default: false
    field :read_at, :utc_datetime_usec

    belongs_to :recipient, TheJudgement.Accounts.User
    belongs_to :last_actor, TheJudgement.Accounts.User

    timestamps(type: :utc_datetime_usec)
  end

  def changeset(notif, attrs) do
    notif
    |> cast(attrs, [
      :recipient_id,
      :type,
      :target_type,
      :target_id,
      :actor_ids,
      :actors_count,
      :last_actor_id,
      :last_event_at,
      :is_read,
      :read_at
    ])
    |> validate_required([:recipient_id, :type, :target_type, :target_id, :last_event_at])
    |> validate_inclusion(:type, @types)
    |> validate_inclusion(:target_type, @target_types)
  end

  def types, do: @types
end
