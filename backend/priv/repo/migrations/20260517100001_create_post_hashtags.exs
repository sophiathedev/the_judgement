defmodule TheJudgement.Repo.Migrations.CreatePostHashtags do
  use Ecto.Migration

  def change do
    create table(:post_hashtags) do
      add :post_id, references(:posts, on_delete: :delete_all), null: false
      add :hashtag_id, references(:hashtags, on_delete: :delete_all), null: false
    end

    create unique_index(:post_hashtags, [:post_id, :hashtag_id])
    create index(:post_hashtags, [:hashtag_id])
  end
end
