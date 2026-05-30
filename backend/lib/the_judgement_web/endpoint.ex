defmodule TheJudgementWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :the_judgement

  # The session will be stored in the cookie and signed,
  # this means its contents can be read but not tampered with.
  # Set :encryption_salt if you would also like to encrypt it.
  @session_options [
    store: :cookie,
    key: "_the_judgement_key",
    signing_salt: "bKnfd+Sg",
    same_site: "Lax"
  ]

  socket "/socket", TheJudgementWeb.UserSocket,
    websocket: [connect_info: [:peer_data, :user_agent]],
    longpoll: false

  # CORS phải nằm TRÊN tất cả các plug khác để mọi response (kể cả lỗi từ
  # CheckRepoStatus / Parsers / static fallback) đều có header CORS.
  # Dev cho phép mọi origin; production nên thay bằng whitelist cụ thể.
  plug CORSPlug,
    origin: "*",
    headers: [
      "Authorization",
      "Content-Type",
      "Accept",
      "Origin",
      "X-Requested-With",
      "X-Filename"
    ],
    max_age: 86400

  # Serve at "/" the static files from "priv/static" directory.
  plug Plug.Static,
    at: "/",
    from: :the_judgement,
    gzip: not code_reloading?,
    only: TheJudgementWeb.static_paths(),
    raise_on_missing_only: code_reloading?

  # Code reloading can be explicitly enabled under the
  # :code_reloader configuration of your endpoint.
  if code_reloading? do
    plug Phoenix.CodeReloader
    plug Phoenix.Ecto.CheckRepoStatus, otp_app: :the_judgement
  end

  plug Plug.RequestId
  plug Plug.Telemetry, event_prefix: [:phoenix, :endpoint]

  plug Plug.Parsers,
    parsers: [:urlencoded, :multipart, :json],
    pass: ["*/*"],
    json_decoder: Phoenix.json_library()

  plug Plug.MethodOverride
  plug Plug.Head
  plug Plug.Session, @session_options
  plug TheJudgementWeb.Router
end
