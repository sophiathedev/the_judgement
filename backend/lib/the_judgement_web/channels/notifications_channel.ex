defmodule TheJudgementWeb.NotificationsChannel do
  use TheJudgementWeb, :channel

  alias TheJudgement.Notifications
  alias TheJudgementWeb.NotificationsJSON

  @impl true
  def join("notifications:" <> uid_str, _payload, socket) do
    user = socket.assigns.current_user

    if Integer.to_string(user.id) == uid_str do
      Phoenix.PubSub.subscribe(TheJudgement.PubSub, Notifications.topic(user.id))
      {:ok, %{unread_count: Notifications.count_unread(user)}, socket}
    else
      {:error, %{reason: "forbidden"}}
    end
  end

  @impl true
  def handle_info({:notification, notif}, socket) do
    user = socket.assigns.current_user
    hydrated = Notifications.hydrate_one(notif)
    push(socket, "notification", NotificationsJSON.serialize(hydrated))
    push(socket, "unread_count", %{count: Notifications.count_unread(user)})
    {:noreply, socket}
  end

  def handle_info({:unread_count_changed, _rid}, socket) do
    user = socket.assigns.current_user
    push(socket, "unread_count", %{count: Notifications.count_unread(user)})
    {:noreply, socket}
  end
end
