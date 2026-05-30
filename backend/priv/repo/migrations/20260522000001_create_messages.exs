defmodule TheJudgement.Repo.Migrations.CreateMessages do
  use Ecto.Migration

  def change do
    create table(:conversations) do
      add :user_a_id, references(:users, on_delete: :delete_all), null: false
      add :user_b_id, references(:users, on_delete: :delete_all), null: false

      add :last_message_id, :bigint
      add :last_message_at, :utc_datetime_usec
      add :last_message_preview, :string

      add :unread_a, :integer, null: false, default: 0
      add :unread_b, :integer, null: false, default: 0

      timestamps(type: :utc_datetime_usec)
    end

    create table(:messages) do
      add :conversation_id, references(:conversations, on_delete: :delete_all), null: false
      add :sender_id, references(:users, on_delete: :delete_all), null: false
      add :body, :text, null: false

      timestamps(type: :utc_datetime_usec)
    end

    alter table(:conversations) do
      modify :last_message_id, references(:messages, on_delete: :nilify_all)
    end

    create unique_index(:conversations, [:user_a_id, :user_b_id])
    create index(:conversations, [:user_a_id, :last_message_at])
    create index(:conversations, [:user_b_id, :last_message_at])

    create index(:messages, [:conversation_id, :id])

    create constraint(:conversations, :user_a_lt_user_b, check: "user_a_id < user_b_id")
  end
end
