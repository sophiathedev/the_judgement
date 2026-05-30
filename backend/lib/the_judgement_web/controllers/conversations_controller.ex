defmodule TheJudgementWeb.ConversationsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.{Accounts, Messages}
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def index(conn, params) do
    user = Guardian.Plug.current_resource(conn)
    before = parse_dt(params["before"])
    rows = Messages.list_conversations(user, before: before, limit: 30)
    render(conn, :index, rows: rows, viewer_id: user.id)
  end

  def create(conn, %{"username" => username}) do
    current = Guardian.Plug.current_resource(conn)

    with %_{} = other <- Accounts.get_user_by_username(username) || :not_found,
         {:ok, conv} <- Messages.get_or_create_conversation(current, other) do
      {:ok, payload} = Messages.get_conversation_for(current, conv.id)

      conn
      |> put_status(:created)
      |> json(%{conversation: serialize_conv(payload, current.id)})
    else
      :not_found -> {:error, :not_found}
      {:error, :self} -> {:error, :forbidden}
      other -> other
    end
  end

  def create(_conn, _), do: {:error, :unprocessable_entity}

  def show(conn, %{"id" => id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, payload} <- Messages.get_conversation_for(user, id) do
      json(conn, %{conversation: serialize_conv(payload, user.id)})
    end
  end

  def unread_total(conn, _) do
    user = Guardian.Plug.current_resource(conn)
    json(conn, %{count: Messages.total_unread(user)})
  end

  def mark_read(conn, %{"id" => id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, payload} <- Messages.get_conversation_for(user, id),
         :ok <- Messages.mark_read(user, payload.conversation) do
      send_resp(conn, 204, "")
    end
  end

  defp serialize_conv(%{conversation: c, other_user: other, unread_count: u}, _viewer_id) do
    %{
      id: c.id,
      other_user: other,
      last_message_at: c.last_message_at,
      last_message_preview: c.last_message_preview,
      unread_count: u
    }
  end

  defp parse_dt(nil), do: nil

  defp parse_dt(s) when is_binary(s) do
    case DateTime.from_iso8601(s) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end

  defp parse_dt(_), do: nil
end
