defmodule TheJudgementWeb.NotificationsJSON do
  def index(%{notifications: ns}), do: %{notifications: Enum.map(ns, &serialize/1)}
  def show(%{notification: n}), do: %{notification: serialize(n)}

  def serialize(n) do
    %{
      id: n.id,
      type: n.type,
      target_type: n.target_type,
      target_id: n.target_id,
      target: Map.get(n, :target_hydrated),
      actors: Map.get(n, :actors_hydrated, []),
      actors_count: n.actors_count,
      is_read: n.is_read,
      last_event_at: n.last_event_at,
      inserted_at: n.inserted_at
    }
  end
end
