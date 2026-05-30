defmodule TheJudgementWeb.MessagesController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Messages
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, %{"conversation_id" => conv_id} = params) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, %{conversation: conv}} <- Messages.get_conversation_for(user, conv_id) do
      before = params["before"]
      msgs = Messages.list_messages(conv.id, before: before, limit: 30)
      render(conn, :index, messages: msgs)
    end
  end

  def create(conn, %{"conversation_id" => conv_id} = params) do
    user = Guardian.Plug.current_resource(conn)
    body = get_in(params, ["message", "body"]) || params["body"] || ""
    media_ids = get_in(params, ["message", "media_ids"]) || params["media_ids"] || []

    with {:ok, %{conversation: conv}} <- Messages.get_conversation_for(user, conv_id),
         {:ok, msg, _conv} <- Messages.send_message(user, conv, body, media_ids) do
      conn
      |> put_status(:created)
      |> render(:show, message: msg)
    end
  end
end
