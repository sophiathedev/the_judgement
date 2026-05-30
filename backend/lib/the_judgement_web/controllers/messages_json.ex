defmodule TheJudgementWeb.MessagesJSON do
  def index(%{messages: msgs}), do: %{messages: Enum.map(msgs, &serialize/1)}
  def show(%{message: m}), do: %{message: serialize(m)}

  def serialize(m) do
    %{
      id: m.id,
      conversation_id: m.conversation_id,
      sender_id: m.sender_id,
      body: m.body,
      inserted_at: m.inserted_at,
      media: serialize_media(m)
    }
  end

  defp serialize_media(%{media: media}) when is_list(media) do
    Enum.map(media, fn mm ->
      %{
        id: mm.id,
        kind: mm.kind,
        url: mm.url,
        content_type: mm.content_type,
        byte_size: mm.byte_size
      }
    end)
  end

  defp serialize_media(_), do: []
end
