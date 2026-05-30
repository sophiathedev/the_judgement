defmodule TheJudgement.Repo do
  use Ecto.Repo,
    otp_app: :the_judgement,
    adapter: Ecto.Adapters.Postgres
end
