defmodule TheJudgement.Repo.Migrations.BackfillPublishedAt do
  @moduledoc """
  Một số post cũ có `is_draft = false` nhưng `published_at IS NULL`
  (do code cũ trước khi field `published_at` được set chuẩn trong `create_post`).

  Hậu quả: `ORDER BY published_at DESC` với mặc định `NULLS FIRST` của Postgres
  đẩy các post cũ lên top, post mới xuống dưới.

  Backfill: `published_at = inserted_at` cho mọi post đã publish nhưng thiếu giá trị.
  """
  use Ecto.Migration

  def up do
    execute("""
    UPDATE posts
    SET published_at = inserted_at
    WHERE is_draft = false AND published_at IS NULL
    """)
  end

  def down, do: :ok
end
