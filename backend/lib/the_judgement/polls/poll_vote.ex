defmodule TheJudgement.Polls.PollVote do
  use Ecto.Schema
  import Ecto.Changeset

  schema "poll_votes" do
    belongs_to :poll, TheJudgement.Polls.Poll
    belongs_to :option, TheJudgement.Polls.PollOption
    belongs_to :user, TheJudgement.Accounts.User

    timestamps(type: :utc_datetime)
  end

  def changeset(vote, attrs) do
    vote
    |> cast(attrs, [:poll_id, :option_id, :user_id])
    |> validate_required([:poll_id, :option_id, :user_id])
    |> unique_constraint([:poll_id, :user_id], name: :poll_votes_poll_id_user_id_index)
    |> foreign_key_constraint(:poll_id)
    |> foreign_key_constraint(:option_id)
    |> foreign_key_constraint(:user_id)
  end
end
