defmodule TheJudgement.Media do
  @moduledoc """
  Quản lý upload media (ảnh/video) cho post.

  File được stream trực tiếp từ Plug.Conn → S3 multipart (không buffer toàn bộ
  vào memory/disk). Frontend gửi raw body với Content-Type tương ứng và header
  `X-Filename` chứa tên file gốc.
  """

  import Ecto.Query
  require Logger

  alias TheJudgement.Repo
  alias TheJudgement.Storage
  alias TheJudgement.Accounts.User
  alias TheJudgement.Posts.Media

  @image_allowed_ext ~w(.jpg .jpeg .png .webp .gif)
  @image_allowed_mime ~w(image/jpeg image/png image/webp image/gif)
  @video_allowed_ext ~w(.mp4 .webm .mov)
  @video_allowed_mime ~w(video/mp4 video/webm video/quicktime)

  @image_max_bytes 10 * 1024 * 1024
  # Cho phép video tới 2GB. Multipart streaming nên RAM không bị ảnh hưởng.
  @video_max_bytes 2 * 1024 * 1024 * 1024
  @max_per_post 4

  # Mỗi lần read_body lấy 1MB. Buffer gom đến >= 8MB rồi gửi part.
  @read_chunk 1 * 1024 * 1024

  def max_per_post, do: @max_per_post

  @doc """
  Stream upload từ Plug.Conn lên S3. Trả `{:ok, %Media{}, conn}` hoặc lỗi.
  """
  def stream_upload_for_user(%User{} = user, conn, filename, content_type) do
    with {:ok, kind, ext} <- detect_kind(filename, content_type) do
      key = build_key(user, ext)
      max = if kind == "video", do: @video_max_bytes, else: @image_max_bytes

      case Storage.start_multipart(key, content_type) do
        {:ok, upload_id} ->
          case stream_loop(conn, key, upload_id, max) do
            {:ok, conn, parts, total_size} ->
              case Storage.complete_multipart(key, upload_id, Enum.reverse(parts)) do
                {:ok, url} ->
                  attrs = %{
                    kind: kind,
                    url: url,
                    content_type: content_type,
                    byte_size: total_size,
                    user_id: user.id
                  }

                  case Media.changeset(%Media{}, attrs) |> Repo.insert() do
                    {:ok, media} ->
                      {:ok, media, conn}

                    {:error, _} = err ->
                      Storage.delete(key)
                      err
                  end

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
  end

  defp stream_loop(conn, key, upload_id, max_bytes) do
    do_stream(conn, key, upload_id, 1, [], 0, max_bytes, <<>>)
  end

  # buffer = phần dữ liệu đã đọc nhưng chưa đủ part size để upload
  defp do_stream(conn, key, upload_id, part_no, parts, total, max, buffer) do
    case Plug.Conn.read_body(conn, length: @read_chunk, read_length: @read_chunk) do
      {:ok, last_chunk, conn} ->
        full = buffer <> last_chunk
        new_total = total + byte_size(last_chunk)

        cond do
          new_total > max ->
            {:error, :media_too_large}

          byte_size(full) == 0 and parts == [] ->
            # Body rỗng — không thể complete multipart không có part. Coi như lỗi.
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
                do_stream(conn, key, upload_id, part_no + 1, [{part_no, etag} | parts], new_total, max, <<>>)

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

  defp build_key(%User{id: user_id}, ext) do
    "posts/#{user_id}_#{:erlang.system_time(:millisecond)}_#{random_suffix()}#{ext}"
  end

  @doc """
  Gắn các media (do user upload, chưa thuộc post nào) vào post.
  Bỏ qua những id không hợp lệ.
  """
  def attach_to_post(%User{id: user_id}, post_id, media_ids) when is_list(media_ids) do
    ids =
      media_ids
      |> Enum.map(&normalize_id/1)
      |> Enum.reject(&is_nil/1)
      |> Enum.uniq()
      |> Enum.take(@max_per_post)

    if ids == [] do
      {:ok, []}
    else
      indexed = Enum.with_index(ids)
      now = DateTime.utc_now() |> DateTime.truncate(:second)

      Enum.each(indexed, fn {media_id, pos} ->
        from(m in Media,
          where: m.id == ^media_id and m.user_id == ^user_id and is_nil(m.post_id)
        )
        |> Repo.update_all(set: [post_id: post_id, position: pos, updated_at: now])
      end)

      list_for_post(post_id)
    end
  end

  def list_for_post(post_id) do
    Media
    |> where([m], m.post_id == ^post_id)
    |> order_by([m], asc: m.position, asc: m.id)
    |> Repo.all()
  end

  defp normalize_id(id) when is_integer(id), do: id

  defp normalize_id(id) when is_binary(id) do
    case Integer.parse(id) do
      {n, ""} when n > 0 -> n
      _ -> nil
    end
  end

  defp normalize_id(_), do: nil

  defp detect_kind(filename, content_type) do
    ext = filename |> to_string() |> Path.extname() |> String.downcase()
    ct = to_string(content_type)

    cond do
      ext in @image_allowed_ext and (ct == "" or ct in @image_allowed_mime) ->
        {:ok, "image", ext}

      ext in @video_allowed_ext and (ct == "" or ct in @video_allowed_mime) ->
        {:ok, "video", ext}

      true ->
        {:error, :invalid_media_type}
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.url_encode64(padding: false)
  end
end
