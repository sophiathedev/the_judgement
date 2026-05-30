# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config

config :the_judgement,
  ecto_repos: [TheJudgement.Repo],
  generators: [timestamp_type: :utc_datetime]

# Configure the endpoint
config :the_judgement, TheJudgementWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [json: TheJudgementWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: TheJudgement.PubSub,
  live_view: [signing_salt: "8DEPZlxj"]

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

# ─── Object storage (MinIO / S3-compatible) ──────────────────────────────────
# Dev mặc định trỏ tới MinIO chạy qua docker-compose. Override qua runtime.exs.
config :ex_aws,
  access_key_id: "minioadmin",
  secret_access_key: "minioadmin",
  region: "us-east-1",
  json_codec: Jason

config :ex_aws, :s3,
  scheme: "http://",
  host: "localhost",
  port: 9000

config :the_judgement, :storage,
  bucket: "default",
  # Public endpoint dùng để build URL cho client (trình duyệt) tải về.
  public_endpoint: "http://localhost:9000"

config :the_judgement, TheJudgement.Auth.Guardian,
  issuer: "the_judgement",
  secret_key: "dev_guardian_secret_replace_in_prod",
  ttl: {60, :minute}

# Timezone DB — bắt buộc khi dùng DateTime với timezone không phải UTC (Oban Cron)
config :elixir, :time_zone_database, Tzdata.TimeZoneDatabase

# Oban — job queue + scheduler. Timezone đặt theo yêu cầu: Asia/Ho_Chi_Minh
config :the_judgement, Oban,
  repo: TheJudgement.Repo,
  queues: [default: 10, likes: 5],
  plugins: [
    {Oban.Plugins.Cron,
     timezone: "Asia/Ho_Chi_Minh",
     crontab: [
       # Flush like cache xuống DB mỗi phút
       {"* * * * *", TheJudgement.Posts.LikeFlushWorker}
     ]}
  ]

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
