defmodule TheJudgement.Repo.Migrations.AddRepostToPosts do
  use Ecto.Migration

  def change do
    alter table(:posts) do
      add :repost_of_id, references(:posts, on_delete: :delete_all), null: true
      add :reposts_count, :integer, default: 0, null: false
    end

    create index(:posts, [:repost_of_id])

    create unique_index(:posts, [:user_id, :repost_of_id],
             where: "repost_of_id IS NOT NULL",
             name: :posts_user_id_repost_of_id_index
           )
  end
end
