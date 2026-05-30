defmodule TheJudgementWeb.MessagesMediaController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Messages
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def create(conn, _params) do
    user = Guardian.Plug.current_resource(conn)
    content_type = conn |> get_req_header("content-type") |> List.first() || ""
    filename = conn |> get_req_header("x-filename") |> List.first() || ""

    if filename == "" do
      {:error, :media_required}
    else
      case Messages.stream_upload_for_user(user, conn, filename, content_type) do
        {:ok, media, conn} ->
          conn
          |> put_status(:created)
          |> json(%{
            media: %{
              id: media.id,
              kind: media.kind,
              url: media.url,
              content_type: media.content_type,
              byte_size: media.byte_size
            }
          })

        {:error, _} = err ->
          err
      end
    end
  end
end
