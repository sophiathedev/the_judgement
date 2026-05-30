defmodule TheJudgement.Polls.Poll do
  use Ecto.Schema
  import Ecto.Changeset

  alias TheJudgement.Polls.PollOption

  schema "polls" do
    field :closes_at, :utc_datetime
    field :total_votes, :integer, default: 0

    belongs_to :post, TheJudgement.Posts.Post

    has_many :options, PollOption, preload_order: [asc: :position]
    has_many :votes, TheJudgement.Polls.PollVote

    timestamps(type: :utc_datetime)
  end

  def changeset(poll, attrs) do
    poll
    |> cast(attrs, [:closes_at, :post_id])
    |> cast_assoc(:options, with: &PollOption.changeset/2, required: true)
    |> validate_required([:closes_at, :post_id])
    |> validate_options_length()
    |> foreign_key_constraint(:post_id)
    |> unique_constraint(:post_id, message: "Post đã có bình chọn")
  end

  defp validate_options_length(changeset) do
    case get_change(changeset, :options) do
      nil ->
        changeset

      options when is_list(options) ->
        count = length(options)

        cond do
          count < 2 ->
            add_error(changeset, :options, "Cần tối thiểu 2 lựa chọn")

          count > 10 ->
            add_error(changeset, :options, "Tối đa 10 lựa chọn")

          true ->
            changeset
        end
    end
  end
end
