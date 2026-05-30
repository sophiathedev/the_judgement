defmodule TheJudgement.Posts.Post do
  use Ecto.Schema
  import Ecto.Changeset

  schema "posts" do
    field :body, :string
    field :is_draft, :boolean, default: false
    field :published_at, :utc_datetime
    field :likes_count, :integer, default: 0
    field :comments_count, :integer, default: 0
    field :bookmarks_count, :integer, default: 0
    field :reposts_count, :integer, default: 0

    field :deleted_at, :utc_datetime
    field :deleted_reason, :string

    belongs_to :user, TheJudgement.Accounts.User
    belongs_to :deleted_by, TheJudgement.Accounts.User

    belongs_to :repost_of, __MODULE__, foreign_key: :repost_of_id
    has_many :reposts, __MODULE__, foreign_key: :repost_of_id

    many_to_many :hashtags, TheJudgement.Posts.Hashtag,
      join_through: "post_hashtags",
      on_replace: :delete

    has_many :comments, TheJudgement.Posts.Comment

    has_one :poll, TheJudgement.Polls.Poll

    has_many :media, TheJudgement.Posts.Media

    has_many :bookmarks, TheJudgement.Posts.Bookmark

    timestamps(type: :utc_datetime)
  end

  def changeset(post, attrs) do
    post
    |> cast(attrs, [:body, :user_id, :is_draft, :published_at, :repost_of_id])
    |> validate_required([:user_id])
    |> validate_body()
    |> foreign_key_constraint(:user_id)
    |> foreign_key_constraint(:repost_of_id)
    |> unique_constraint([:user_id, :repost_of_id],
      name: :posts_user_id_repost_of_id_index,
      message: "bạn đã đăng lại bài này rồi"
    )
  end

  # Body bắt buộc cho post thường; với repost (có repost_of_id) thì caption tuỳ chọn.
  defp validate_body(changeset) do
    repost? = not is_nil(get_field(changeset, :repost_of_id))

    if repost? do
      changeset
      |> validate_length(:body,
        max: 2000,
        too_long: "không được vượt quá 2000 ký tự"
      )
    else
      changeset
      |> validate_required([:body], message: "không được để trống")
      |> validate_length(:body,
        min: 1,
        max: 2000,
        too_short: "không được để trống",
        too_long: "không được vượt quá 2000 ký tự"
      )
    end
  end
end
