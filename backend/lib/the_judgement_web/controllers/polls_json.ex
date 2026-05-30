defmodule TheJudgementWeb.PollsJSON do
  @moduledoc """
  Serialize Poll. Logic ẩn count/% trước khi user vote:
  - `reveal? = poll.closed || my_vote_option_id != nil`
  - Nếu không reveal → `votes_count`/`percentage` trả `nil`

  `can_vote = current_user != nil && !is_author && my_vote_option_id == nil && !closed`.
  """

  def show(%{poll: poll} = assigns) do
    cu = Map.get(assigns, :current_user)
    mv = Map.get(assigns, :my_vote_option_id)
    is_author = Map.get(assigns, :is_author, false)
    %{poll: serialize(poll, cu, mv, is_author)}
  end

  def serialize(nil, _cu, _mv, _is_author), do: nil
  def serialize(%Ecto.Association.NotLoaded{}, _cu, _mv, _is_author), do: nil

  def serialize(poll, current_user, my_vote_option_id, is_author) do
    closed = DateTime.compare(poll.closes_at, DateTime.utc_now()) != :gt
    reveal? = closed or not is_nil(my_vote_option_id)

    %{
      id: poll.id,
      closes_at: poll.closes_at,
      total_votes: poll.total_votes,
      closed: closed,
      my_vote_option_id: my_vote_option_id,
      can_vote:
        current_user != nil and not is_author and is_nil(my_vote_option_id) and not closed,
      options:
        Enum.map(poll.options || [], fn o ->
          %{
            id: o.id,
            position: o.position,
            body: o.body,
            votes_count: if(reveal?, do: o.votes_count, else: nil),
            percentage:
              if reveal? and poll.total_votes > 0 do
                Float.round(o.votes_count / poll.total_votes * 100, 1)
              else
                nil
              end
          }
        end)
    }
  end
end
