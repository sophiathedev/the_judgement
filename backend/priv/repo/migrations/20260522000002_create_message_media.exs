defmodule TheJudgement.Repo.Migrations.CreateMessageMedia do
  use Ecto.Migration

  def change do
    create table(:message_media) do
      add :message_id, references(:messages, on_delete: :delete_all), null: true
      add :user_id, references(:users, on_delete: :delete_all), null: false
      add :kind, :string, null: false
      add :url, :string, null: false
      add :content_type, :string, null: false
      add :byte_size, :integer, null: false
      add :position, :integer, null: false, default: 0

      timestamps(type: :utc_datetime)
    end

    create index(:message_media, [:message_id])
    create index(:message_media, [:user_id])
  end
end
