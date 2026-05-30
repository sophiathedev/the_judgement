defmodule TheJudgement.Storage.Streamer do
  @moduledoc """
  Stream upload từ `Plug.Conn` lên object storage qua multipart, dùng chung cho
  cả post media và message media.

  Không buffer toàn bộ vào memory: read theo chunk 1MB, gom đủ ≥ 8MB rồi
  `upload_part`. Trả `{:ok, public_url, total_size, conn}` hoặc lỗi.
  """

  require Logger
  alias TheJudgement.Storage

  @read_chunk 1 * 1024 * 1024

  def stream_upload(conn, key, content_type, max_bytes) do
    case Storage.start_multipart(key, content_type) do
      {:ok, upload_id} ->
        case stream_loop(conn, key, upload_id, max_bytes) do
          {:ok, conn, parts, total_size} ->
            case Storage.complete_multipart(key, upload_id, Enum.reverse(parts)) do
              {:ok, url} ->
                {:ok, url, total_size, conn}

              {:error, reason} ->
                Logger.error("complete_multipart failed: #{inspect(reason)}")
                Storage.abort_multipart(key, upload_id)
                {:error, :invalid_media}
            end

          {:error, :media_too_large} ->
            Storage.abort_multipart(key, upload_id)
            {:error, :media_too_large}

          {:error, reason} ->
            Logger.error("stream_loop failed: #{inspect(reason)}")
            Storage.abort_multipart(key, upload_id)
            {:error, :invalid_media}
        end

      {:error, reason} ->
        Logger.error("start_multipart failed: #{inspect(reason)}")
        {:error, :invalid_media}
    end
  end

  defp stream_loop(conn, key, upload_id, max_bytes) do
    do_stream(conn, key, upload_id, 1, [], 0, max_bytes, <<>>)
  end

  defp do_stream(conn, key, upload_id, part_no, parts, total, max, buffer) do
    case Plug.Conn.read_body(conn, length: @read_chunk, read_length: @read_chunk) do
      {:ok, last_chunk, conn} ->
        full = buffer <> last_chunk
        new_total = total + byte_size(last_chunk)

        cond do
          new_total > max ->
            {:error, :media_too_large}

          byte_size(full) == 0 and parts == [] ->
            {:error, :empty_body}

          byte_size(full) == 0 ->
            {:ok, conn, parts, total}

          true ->
            case Storage.upload_part(key, upload_id, part_no, full) do
              {:ok, etag} ->
                {:ok, conn, [{part_no, etag} | parts], new_total}

              {:error, _} = err ->
                err
            end
        end

      {:more, chunk, conn} ->
        new_total = total + byte_size(chunk)

        if new_total > max do
          {:error, :media_too_large}
        else
          full = buffer <> chunk

          if byte_size(full) >= Storage.part_size() do
            case Storage.upload_part(key, upload_id, part_no, full) do
              {:ok, etag} ->
                do_stream(
                  conn,
                  key,
                  upload_id,
                  part_no + 1,
                  [{part_no, etag} | parts],
                  new_total,
                  max,
                  <<>>
                )

              {:error, _} = err ->
                err
            end
          else
            do_stream(conn, key, upload_id, part_no, parts, new_total, max, full)
          end
        end

      {:error, _} = err ->
        err
    end
  end
end
