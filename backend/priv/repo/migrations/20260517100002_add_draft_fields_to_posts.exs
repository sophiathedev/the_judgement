defmodule TheJudgement.Repo.Migrations.AddDraftFieldsToPosts do
  use Ecto.Migration

  def change do
    alter table(:posts) do
      add :is_draft, :boolean, null: false, default: false
      add :published_at, :utc_datetime, null: true
    end

    create index(:posts, [:user_id, :is_draft])
  end
end
