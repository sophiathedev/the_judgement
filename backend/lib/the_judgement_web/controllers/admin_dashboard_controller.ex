defmodule TheJudgementWeb.AdminDashboardController do
  use TheJudgementWeb, :controller

  alias TheJudgement.Admin

  action_fallback TheJudgementWeb.FallbackController

  def stats(conn, _params) do
    json(conn, %{data: Admin.dashboard_stats()})
  end
end
