defmodule TheJudgementWeb.ConversationsJSON do
  def index(%{rows: rows, viewer_id: viewer_id}) do
    %{conversations: Enum.map(rows, &serialize(&1, viewer_id))}
  end

  def serialize(%{conversation: c, other_user: other, unread_count: u}, _viewer_id) do
    %{
      id: c.id,
      other_user: other,
      last_message_at: c.last_message_at,
      last_message_preview: c.last_message_preview,
      unread_count: u
    }
  end
end
