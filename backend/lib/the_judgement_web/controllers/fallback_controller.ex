defmodule TheJudgementWeb.FallbackController do
  use Phoenix.Controller, formats: [:json]

  def call(conn, {:error, %Ecto.Changeset{} = changeset}) do
    conn
    |> put_status(:bad_request)
    |> put_view(json: TheJudgementWeb.ChangesetJSON)
    |> render(:error, changeset: changeset)
  end

  def call(conn, {:error, :not_found}) do
    conn
    |> put_status(:not_found)
    |> put_view(json: TheJudgementWeb.ErrorJSON)
    |> render(:"404")
  end

  def call(conn, {:error, :unauthorized}) do
    conn
    |> put_status(:unauthorized)
    |> put_view(json: TheJudgementWeb.ErrorJSON)
    |> render(:"401")
  end

  def call(conn, {:error, :unprocessable_entity}) do
    conn
    |> put_status(:unprocessable_entity)
    |> put_view(json: TheJudgementWeb.ErrorJSON)
    |> render(:"422")
  end

  def call(conn, {:error, :invalid_credentials}) do
    conn
    |> put_status(:bad_request)
    |> json(%{non_field_errors: ["Tên đăng nhập hoặc mật khẩu không chính xác."]})
  end

  def call(conn, {:error, :banned}) do
    conn
    |> put_status(:forbidden)
    |> json(%{detail: "Tài khoản đã bị khoá."})
  end

  def call(conn, {:error, :already_published}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Bài viết đã được đăng."})
  end

  def call(conn, {:error, :forbidden}) do
    conn
    |> put_status(:forbidden)
    |> json(%{detail: "Bạn không có quyền thực hiện hành động này."})
  end

  def call(conn, {:error, :invalid_parent}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Không thể trả lời một câu trả lời."})
  end

  def call(conn, {:error, :already_voted}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Bạn đã bình chọn rồi."})
  end

  def call(conn, {:error, :poll_closed}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Bình chọn đã kết thúc."})
  end

  def call(conn, {:error, :cannot_repost_repost}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Không thể đăng lại một bài đăng lại."})
  end

  def call(conn, {:error, :already_following}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Bạn đã theo dõi người này rồi."})
  end

  def call(conn, {:error, :not_following}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Bạn chưa theo dõi người này."})
  end

  def call(conn, {:error, :avatar_required}) do
    conn
    |> put_status(:bad_request)
    |> json(%{detail: "Vui lòng chọn ảnh đại diện."})
  end

  def call(conn, {:error, :avatar_too_large}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Ảnh quá lớn (tối đa 5MB)."})
  end

  def call(conn, {:error, :invalid_avatar_type}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Định dạng ảnh không hợp lệ (chỉ JPG/PNG/WEBP/GIF)."})
  end

  def call(conn, {:error, :invalid_avatar}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Không đọc được tệp ảnh."})
  end

  def call(conn, {:error, :cover_required}) do
    conn
    |> put_status(:bad_request)
    |> json(%{detail: "Vui lòng chọn ảnh bìa."})
  end

  def call(conn, {:error, :cover_too_large}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Ảnh bìa quá lớn (tối đa 8MB)."})
  end

  def call(conn, {:error, :invalid_cover_type}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Định dạng ảnh bìa không hợp lệ (chỉ JPG/PNG/WEBP/GIF)."})
  end

  def call(conn, {:error, :invalid_cover}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Không đọc được tệp ảnh bìa."})
  end

  def call(conn, {:error, :invalid_current_password}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Mật khẩu hiện tại không chính xác."})
  end

  def call(conn, {:error, :media_required}) do
    conn
    |> put_status(:bad_request)
    |> json(%{detail: "Vui lòng chọn tệp."})
  end

  def call(conn, {:error, :media_too_large}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Tệp quá lớn (ảnh tối đa 10MB, video tối đa 100MB)."})
  end

  def call(conn, {:error, :invalid_media_type}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Định dạng tệp không hợp lệ (ảnh JPG/PNG/WEBP/GIF hoặc video MP4/WEBM/MOV)."})
  end

  def call(conn, {:error, :invalid_media}) do
    conn
    |> put_status(:unprocessable_entity)
    |> json(%{detail: "Không đọc được tệp."})
  end
end
