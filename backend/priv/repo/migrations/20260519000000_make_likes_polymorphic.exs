defmodule TheJudgement.Repo.Migrations.MakeLikesPolymorphic do
  use Ecto.Migration

  def up do
    # 1. Thêm cột mới (nullable để backfill)
    alter table(:likes) do
      add :likable_type, :string, size: 32
      add :likable_id, :bigint
    end

    flush()

    # 2. Backfill từ post_id
    execute(
      "UPDATE likes SET likable_type = 'post', likable_id = post_id WHERE likable_id IS NULL"
    )

    # 3. Khoá NOT NULL cho cột mới, relax post_id thành nullable
    #    (giữ lại cột post_id để rollback an toàn — drop migration sau nếu cần)
    alter table(:likes) do
      modify :likable_type, :string, size: 32, null: false
      modify :likable_id, :bigint, null: false
      modify :post_id, :bigint, null: true
    end

    # 4. Hoán đổi index
    drop unique_index(:likes, [:user_id, :post_id])
    drop index(:likes, [:post_id])

    create unique_index(:likes, [:user_id, :likable_type, :likable_id])
    create index(:likes, [:likable_type, :likable_id])
  end

  def down do
    drop unique_index(:likes, [:user_id, :likable_type, :likable_id])
    drop index(:likes, [:likable_type, :likable_id])

    create unique_index(:likes, [:user_id, :post_id])
    create index(:likes, [:post_id])

    alter table(:likes) do
      modify :post_id, :bigint, null: false
      remove :likable_type
      remove :likable_id
    end
  end
end
