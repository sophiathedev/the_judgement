defmodule TheJudgement.Follows.Follow do
  use Ecto.Schema
  import Ecto.Changeset

  schema "follows" do
    belongs_to :follower, TheJudgement.Accounts.User
    belongs_to :followed, TheJudgement.Accounts.User

    timestamps(type: :utc_datetime)
  end

  def changeset(follow, attrs) do
    follow
    |> cast(attrs, [:follower_id, :followed_id])
    |> validate_required([:follower_id, :followed_id])
    |> validate_not_self()
    |> unique_constraint([:follower_id, :followed_id])
    |> foreign_key_constraint(:follower_id)
    |> foreign_key_constraint(:followed_id)
  end

  defp validate_not_self(changeset) do
    follower = get_field(changeset, :follower_id)
    followed = get_field(changeset, :followed_id)

    if follower && followed && follower == followed do
      add_error(changeset, :followed_id, "không thể tự theo dõi chính mình")
    else
      changeset
    end
  end
end
