defmodule TheJudgement.Repo.Migrations.AddRoleAndBannedAtToUsers do
  use Ecto.Migration

  def change do
    alter table(:users) do
      add :role, :string, default: "user", null: false
      add :banned_at, :utc_datetime
      add :banned_reason, :string
    end

    create index(:users, [:role])
    create index(:users, [:banned_at])
  end
end
