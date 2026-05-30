defmodule TheJudgement.Repo.Migrations.AddPrivateToUsers do
  use Ecto.Migration

  def change do
    alter table(:users) do
      add :private, :boolean, default: false, null: false
    end
  end
end
