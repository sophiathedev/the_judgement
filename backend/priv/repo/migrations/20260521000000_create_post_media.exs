defmodule TheJudgement.Repo.Migrations.CreatePostMedia do
  use Ecto.Migration

  def change do
    create table(:post_media) do
      add :post_id, references(:posts, on_delete: :delete_all), null: true
      add :user_id, references(:users, on_delete: :delete_all), null: false
      add :kind, :string, null: false
      add :url, :string, null: false
      add :content_type, :string, null: false
      add :byte_size, :integer, null: false
      add :position, :integer, null: false, default: 0

      timestamps(type: :utc_datetime)
    end

    create index(:post_media, [:post_id])
    create index(:post_media, [:user_id])
  end
end
