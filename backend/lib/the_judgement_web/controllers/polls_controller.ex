defmodule TheJudgementWeb.PollsController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Polls
  alias TheJudgement.Auth.Guardian

  action_fallback TheJudgementWeb.FallbackController

  def vote(conn, %{"id" => id, "option_id" => option_id}) do
    user = Guardian.Plug.current_resource(conn)

    with {:ok, poll} <- Polls.vote(user, id, option_id) do
      # `poll` đã preload :options + :post → is_author chính xác
      is_author = poll.post.user_id == user.id

      render(conn, :show,
        poll: poll,
        current_user: user,
        my_vote_option_id: option_id_int(option_id),
        is_author: is_author
      )
    end
  end

  defp option_id_int(id) when is_integer(id), do: id

  defp option_id_int(id) when is_binary(id) do
    case Integer.parse(id) do
      {n, ""} -> n
      _ -> nil
    end
  end
end
