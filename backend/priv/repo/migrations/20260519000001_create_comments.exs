defmodule TheJudgement.Repo.Migrations.CreateComments do
  use Ecto.Migration

  def change do
    create table(:comments) do
      add :post_id, references(:posts, on_delete: :delete_all), null: false
      add :parent_id, references(:comments, on_delete: :delete_all), null: true
      add :user_id, references(:users, on_delete: :delete_all), null: false
      add :body, :text, null: false
      add :likes_count, :integer, default: 0, null: false

      timestamps(type: :utc_datetime)
    end

    create index(:comments, [:post_id, :inserted_at])
    create index(:comments, [:parent_id])
    create index(:comments, [:user_id])

    alter table(:posts) do
      add :comments_count, :integer, default: 0, null: false
    end
  end
end
