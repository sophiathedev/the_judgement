defmodule TheJudgement.Posts.Hashtag do
  use Ecto.Schema
  import Ecto.Changeset

  schema "hashtags" do
    field :name, :string
    field :posts_count, :integer, default: 0

    many_to_many :posts, TheJudgement.Posts.Post,
      join_through: "post_hashtags",
      on_replace: :delete

    timestamps(type: :utc_datetime)
  end

  def changeset(hashtag, attrs) do
    hashtag
    |> cast(attrs, [:name])
    |> validate_required([:name])
    |> validate_length(:name, min: 1, max: 50)
    |> unique_constraint(:name)
  end
end
