defmodule TheJudgement.Polls.PollOption do
  use Ecto.Schema
  import Ecto.Changeset

  schema "poll_options" do
    field :position, :integer
    field :body, :string
    field :votes_count, :integer, default: 0

    belongs_to :poll, TheJudgement.Polls.Poll

    timestamps(type: :utc_datetime)
  end

  def changeset(option, attrs) do
    option
    |> cast(attrs, [:position, :body, :poll_id])
    |> update_change(:body, &maybe_trim/1)
    |> validate_required([:position, :body], message: "không được để trống")
    |> validate_length(:body,
      min: 1,
      max: 80,
      too_short: "không được để trống",
      too_long: "không được vượt quá 80 ký tự"
    )
    |> validate_number(:position, greater_than_or_equal_to: 0, less_than: 10)
  end

  defp maybe_trim(nil), do: nil
  defp maybe_trim(s) when is_binary(s), do: String.trim(s)
end
