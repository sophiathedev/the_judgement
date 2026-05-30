defmodule TheJudgement.Auth.Pipeline do
  use Guardian.Plug.Pipeline,
    otp_app: :the_judgement,
    module: TheJudgement.Auth.Guardian,
    error_handler: TheJudgement.Auth.ErrorHandler

  plug Guardian.Plug.VerifyHeader, scheme: "Bearer"
  plug Guardian.Plug.EnsureAuthenticated
  plug Guardian.Plug.LoadResource, allow_blank: false
end
