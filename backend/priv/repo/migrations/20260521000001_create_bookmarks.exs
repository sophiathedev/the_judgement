defmodule TheJudgement.Repo.Migrations.CreateBookmarks do
  use Ecto.Migration

  def change do
    create table(:bookmarks) do
      add :user_id, references(:users, on_delete: :delete_all), null: false
      add :post_id, references(:posts, on_delete: :delete_all), null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:bookmarks, [:user_id, :post_id])
    create index(:bookmarks, [:user_id, :inserted_at])
    create index(:bookmarks, [:post_id])

    alter table(:posts) do
      add :bookmarks_count, :integer, default: 0, null: false
    end
  end
end
