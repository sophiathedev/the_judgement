defmodule TheJudgementWeb.NotificationsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Notifications

  def index(conn, params) do
    user = Guardian.Plug.current_resource(conn)
    before = parse_dt(params["before"])
    notifs = Notifications.list_for(user, before: before, limit: 30)
    render(conn, :index, notifications: notifs)
  end

  def unread_count(conn, _params) do
    user = Guardian.Plug.current_resource(conn)
    json(conn, %{count: Notifications.count_unread(user)})
  end

  def mark_read(conn, %{"id" => id}) do
    user = Guardian.Plug.current_resource(conn)
    Notifications.mark_read(user, id)
    send_resp(conn, 204, "")
  end

  def mark_all_read(conn, _params) do
    user = Guardian.Plug.current_resource(conn)
    Notifications.mark_all_read(user)
    send_resp(conn, 204, "")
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
