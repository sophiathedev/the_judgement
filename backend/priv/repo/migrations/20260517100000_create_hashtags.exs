defmodule TheJudgement.Repo.Migrations.CreateHashtags do
  use Ecto.Migration

  def change do
    create table(:hashtags) do
      add :name, :string, null: false
      add :posts_count, :integer, null: false, default: 0

      timestamps(type: :utc_datetime)
    end

    create unique_index(:hashtags, [:name])
    create index(:hashtags, [:posts_count])
  end
end
