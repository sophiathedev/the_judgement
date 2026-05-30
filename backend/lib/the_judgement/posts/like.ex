defmodule TheJudgement.Posts.Like do
  @moduledoc """
  Polymorphic like — gắn vào Post hoặc Comment qua `likable_type` + `likable_id`.
  """
  use Ecto.Schema
  import Ecto.Changeset

  @likable_types ~w(post comment)

  schema "likes" do
    field :likable_type, :string
    field :likable_id, :integer

    belongs_to :user, TheJudgement.Accounts.User

    timestamps(type: :utc_datetime)
  end

  def changeset(like, attrs) do
    like
    |> cast(attrs, [:user_id, :likable_type, :likable_id])
    |> validate_required([:user_id, :likable_type, :likable_id])
    |> validate_inclusion(:likable_type, @likable_types)
    |> unique_constraint([:user_id, :likable_type, :likable_id])
    |> foreign_key_constraint(:user_id)
  end

  def likable_types, do: @likable_types
end
