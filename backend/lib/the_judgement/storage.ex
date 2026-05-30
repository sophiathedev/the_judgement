defmodule TheJudgement.Storage do
  @moduledoc """
  Wrapper mỏng quanh ExAws.S3 để upload/xoá file lên object storage
  (MinIO trong dev, S3 trong prod).

  Bucket được cấu hình anonymous-read, nên client dùng URL công khai
  `<public_endpoint>/<bucket>/<key>` để tải file.
  """

  require Logger

  # AWS yêu cầu part size tối thiểu 5MB (trừ part cuối). Dùng 8MB cho throughput tốt
  # mà vẫn an toàn về memory (chỉ giữ 1 part trong RAM tại 1 thời điểm).
  @part_size 8 * 1024 * 1024

  def part_size, do: @part_size

  @doc """
  Upload nội dung file lên storage tại `key` (đọc toàn bộ vào memory, dùng cho file nhỏ).
  Trả `{:ok, public_url}` hoặc `{:error, reason}`.
  """
  def put_file(key, source_path, content_type) when is_binary(key) do
    case File.read(source_path) do
      {:ok, body} ->
        opts = if is_binary(content_type), do: [content_type: content_type], else: []

        ExAws.S3.put_object(bucket(), key, body, opts)
        |> ExAws.request()
        |> case do
          {:ok, _resp} -> {:ok, public_url(key)}
          {:error, reason} = err ->
            Logger.error("Storage.put_file failed: #{inspect(reason)}")
            err
        end

      {:error, reason} = err ->
        Logger.error("Storage.put_file read failed: #{inspect(reason)}")
        err
    end
  end

  @doc """
  Khởi tạo multipart upload. Trả `{:ok, upload_id}`.
  """
  def start_multipart(key, content_type) when is_binary(key) do
    opts = if is_binary(content_type), do: [content_type: content_type], else: []

    ExAws.S3.initiate_multipart_upload(bucket(), key, opts)
    |> ExAws.request()
    |> case do
      {:ok, %{body: %{upload_id: upload_id}}} -> {:ok, upload_id}
      {:error, _} = err -> err
    end
  end

  @doc """
  Upload 1 part. Trả `{:ok, etag}` để gom lại complete sau.
  """
  def upload_part(key, upload_id, part_number, body) when is_binary(body) do
    ExAws.S3.upload_part(bucket(), key, upload_id, part_number, body)
    |> ExAws.request()
    |> case do
      {:ok, %{headers: headers}} ->
        case List.keyfind(headers, "ETag", 0) || List.keyfind(headers, "etag", 0) do
          {_, etag} -> {:ok, etag}
          nil -> {:error, :missing_etag}
        end

      {:error, _} = err ->
        err
    end
  end

  @doc """
  Kết thúc multipart upload với danh sách `[{part_number, etag}]` đã thu thập.
  """
  def complete_multipart(key, upload_id, parts) do
    ExAws.S3.complete_multipart_upload(bucket(), key, upload_id, parts)
    |> ExAws.request()
    |> case do
      {:ok, _} -> {:ok, public_url(key)}
      {:error, _} = err -> err
    end
  end

  @doc """
  Huỷ multipart upload (cleanup khi giữa chừng có lỗi).
  """
  def abort_multipart(key, upload_id) do
    ExAws.S3.abort_multipart_upload(bucket(), key, upload_id)
    |> ExAws.request()
    |> case do
      {:ok, _} -> :ok
      {:error, reason} ->
        Logger.warning("Storage.abort_multipart failed for #{key}: #{inspect(reason)}")
        :error
    end
  end

  @doc """
  Xoá object. Không trả lỗi để dùng cho cleanup (best-effort).
  """
  def delete(key) when is_binary(key) and key != "" do
    ExAws.S3.delete_object(bucket(), key)
    |> ExAws.request()
    |> case do
      {:ok, _} -> :ok
      {:error, reason} ->
        Logger.warning("Storage.delete failed for #{key}: #{inspect(reason)}")
        :error
    end
  end

  def delete(_), do: :ok

  @doc """
  Build public URL cho key đã lưu (không gọi API, chỉ ghép chuỗi).
  """
  def public_url(key) when is_binary(key) do
    "#{public_endpoint()}/#{bucket()}/#{key}"
  end

  def bucket do
    storage_config() |> Keyword.fetch!(:bucket)
  end

  defp public_endpoint do
    storage_config() |> Keyword.fetch!(:public_endpoint) |> String.trim_trailing("/")
  end

  defp storage_config do
    Application.fetch_env!(:the_judgement, :storage)
  end
end
