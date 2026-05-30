defmodule TheJudgement.Repo.Migrations.CreateNotifications do
  use Ecto.Migration

  def change do
    create table(:notifications) do
      add :recipient_id, references(:users, on_delete: :delete_all), null: false
      add :type, :string, null: false
      add :target_type, :string, null: false
      add :target_id, :bigint, null: false

      add :actor_ids, {:array, :bigint}, null: false, default: []
      add :actors_count, :integer, null: false, default: 0
      add :last_actor_id, references(:users, on_delete: :nilify_all)
      add :last_event_at, :utc_datetime_usec, null: false

      add :is_read, :boolean, null: false, default: false
      add :read_at, :utc_datetime_usec

      timestamps(type: :utc_datetime_usec)
    end

    create unique_index(:notifications, [:recipient_id, :type, :target_type, :target_id])
    create index(:notifications, [:recipient_id, :is_read, :last_event_at])
    create index(:notifications, [:recipient_id, :last_event_at])
  end
end
