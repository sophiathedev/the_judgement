defmodule TheJudgement.Repo.Migrations.AddDeletedAtToComments do
  use Ecto.Migration

  def change do
    alter table(:comments) do
      add :deleted_at, :utc_datetime
      add :deleted_reason, :string
      add :deleted_by_id, references(:users, on_delete: :nilify_all)
    end

    create index(:comments, [:deleted_at])
  end
end
