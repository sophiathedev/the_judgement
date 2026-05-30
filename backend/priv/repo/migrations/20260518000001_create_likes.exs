defmodule TheJudgement.Repo.Migrations.CreateLikes do
  use Ecto.Migration

  def change do
    create table(:likes) do
      add :user_id, references(:users, on_delete: :delete_all), null: false
      add :post_id, references(:posts, on_delete: :delete_all), null: false

      timestamps(type: :utc_datetime)
    end

    # Đảm bảo 1 user chỉ like 1 post đúng 1 lần
    create unique_index(:likes, [:user_id, :post_id])
    create index(:likes, [:post_id])

    # Denormalized counter trên posts để tránh COUNT() khi list
    alter table(:posts) do
      add :likes_count, :integer, default: 0, null: false
    end

    create index(:posts, [:likes_count])
  end
end
