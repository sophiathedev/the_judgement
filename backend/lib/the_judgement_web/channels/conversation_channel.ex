defmodule TheJudgementWeb.ConversationChannel do
  @moduledoc """
  Channel cho 1 conversation cụ thể: `conversation:<conv_id>`.

  - Trên `join`: kiểm tra viewer là thành viên, mark read, subscribe PubSub.
  - `handle_in("send", %{"body" => body})`: gửi tin nhắn (đi qua context).
  - `handle_in("typing", _)`: broadcast_from typing indicator (không lưu DB).
  - `handle_in("read", _)`: mark read.
  - PubSub `{:new_message, msg}` → push xuống client.
  """
  use TheJudgementWeb, :channel

  alias TheJudgement.Messages
  alias TheJudgementWeb.MessagesJSON

  @impl true
  def join("conversation:" <> conv_id_str, _payload, socket) do
    user = socket.assigns.current_user

    with {:ok, payload} <- Messages.get_conversation_for(user, conv_id_str) do
      conv = payload.conversation
      :ok = Messages.mark_read(user, conv)

      # Channel tự động subscribe vào topic "conversation:<id>" khi join;
      # PubSub broadcast cùng topic sẽ đến qua handle_info — không cần subscribe thủ công.

      socket =
        socket
        |> assign(:conversation_id, conv.id)
        |> assign(:other_user_id, payload.other_user && payload.other_user.id)

      {:ok,
       %{
         conversation: %{
           id: conv.id,
           other_user: payload.other_user
         }
       }, socket}
    else
      {:error, :not_found} -> {:error, %{reason: "not_found"}}
      {:error, :forbidden} -> {:error, %{reason: "forbidden"}}
      _ -> {:error, %{reason: "unknown"}}
    end
  end

  @impl true
  def handle_in("send", payload, socket) do
    body = Map.get(payload, "body", "")
    media_ids = Map.get(payload, "media_ids", [])

    if not is_binary(body) or not is_list(media_ids) do
      {:reply, {:error, %{reason: "invalid"}}, socket}
    else
      user = socket.assigns.current_user
      conv_id = socket.assigns.conversation_id

      case Messages.get_conversation(conv_id) do
        nil ->
          {:reply, {:error, %{reason: "not_found"}}, socket}

        conv ->
          case Messages.send_message(user, conv, body, media_ids) do
            {:ok, msg, _conv} ->
              {:reply, {:ok, MessagesJSON.serialize(msg)}, socket}

            {:error, :empty} ->
              {:reply, {:error, %{reason: "empty"}}, socket}

            {:error, %Ecto.Changeset{}} ->
              {:reply, {:error, %{reason: "invalid"}}, socket}

            {:error, :forbidden} ->
              {:reply, {:error, %{reason: "forbidden"}}, socket}
          end
      end
    end
  end

  def handle_in("read", _payload, socket) do
    user = socket.assigns.current_user
    conv_id = socket.assigns.conversation_id

    case Messages.get_conversation(conv_id) do
      nil ->
        {:reply, {:error, %{reason: "not_found"}}, socket}

      conv ->
        :ok = Messages.mark_read(user, conv)
        {:reply, :ok, socket}
    end
  end

  def handle_in("typing", _payload, socket) do
    user = socket.assigns.current_user

    broadcast_from!(socket, "typing", %{
      user_id: user.id,
      username: user.username
    })

    {:noreply, socket}
  end

  @impl true
  def handle_info({:new_message, msg}, socket) do
    push(socket, "new_message", MessagesJSON.serialize(msg))
    {:noreply, socket}
  end

  def handle_info(_other, socket), do: {:noreply, socket}
end
