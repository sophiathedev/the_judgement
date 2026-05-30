defmodule TheJudgement.Repo.Migrations.CreatePolls do
  use Ecto.Migration

  def change do
    create table(:polls) do
      add :post_id, references(:posts, on_delete: :delete_all), null: false
      add :closes_at, :utc_datetime, null: false
      add :total_votes, :integer, default: 0, null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:polls, [:post_id])
    create index(:polls, [:closes_at])

    create table(:poll_options) do
      add :poll_id, references(:polls, on_delete: :delete_all), null: false
      add :position, :smallint, null: false
      add :body, :string, size: 80, null: false
      add :votes_count, :integer, default: 0, null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:poll_options, [:poll_id, :position])

    create table(:poll_votes) do
      add :poll_id, references(:polls, on_delete: :delete_all), null: false
      add :option_id, references(:poll_options, on_delete: :delete_all), null: false
      add :user_id, references(:users, on_delete: :delete_all), null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:poll_votes, [:poll_id, :user_id])
    create index(:poll_votes, [:option_id])
  end
end
