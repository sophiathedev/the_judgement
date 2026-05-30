defmodule TheJudgement.Posts.Comment do
  use Ecto.Schema
  import Ecto.Changeset

  schema "comments" do
    field :body, :string
    field :likes_count, :integer, default: 0

    field :deleted_at, :utc_datetime
    field :deleted_reason, :string

    belongs_to :post, TheJudgement.Posts.Post
    belongs_to :user, TheJudgement.Accounts.User
    belongs_to :parent, TheJudgement.Posts.Comment
    belongs_to :deleted_by, TheJudgement.Accounts.User

    has_many :replies, TheJudgement.Posts.Comment, foreign_key: :parent_id

    timestamps(type: :utc_datetime)
  end

  def changeset(comment, attrs) do
    comment
    |> cast(attrs, [:body, :user_id, :post_id, :parent_id])
    |> validate_required([:body, :user_id, :post_id], message: "không được để trống")
    |> validate_length(:body,
      min: 1,
      max: 1000,
      too_short: "không được để trống",
      too_long: "không được vượt quá 1000 ký tự"
    )
    |> foreign_key_constraint(:user_id)
    |> foreign_key_constraint(:post_id)
    |> foreign_key_constraint(:parent_id)
  end
end
