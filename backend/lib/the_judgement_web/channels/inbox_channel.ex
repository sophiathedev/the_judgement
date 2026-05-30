defmodule TheJudgementWeb.InboxChannel do
  @moduledoc """
  Channel cho danh sách inbox của 1 user: `inbox:<user_id>`.
  Push event mỗi khi 1 conversation của user có cập nhật (tin nhắn mới, mark-read).
  """
  use TheJudgementWeb, :channel

  alias TheJudgement.Messages

  @impl true
  def join("inbox:" <> uid_str, _payload, socket) do
    user = socket.assigns.current_user

    if Integer.to_string(user.id) == uid_str do
      # Channel auto-subscribe topic "inbox:<uid>" — trùng với inbox_topic/1,
      # nên `{:conversation_updated, ...}` từ context sẽ đến qua handle_info.
      {:ok, %{unread_total: Messages.total_unread(user)}, socket}
    else
      {:error, %{reason: "forbidden"}}
    end
  end

  @impl true
  def handle_info({:conversation_updated, summary}, socket) do
    user = socket.assigns.current_user

    push(socket, "conversation_updated", summary)
    push(socket, "unread_total", %{count: Messages.total_unread(user)})

    {:noreply, socket}
  end

  def handle_info(_, socket), do: {:noreply, socket}
end
