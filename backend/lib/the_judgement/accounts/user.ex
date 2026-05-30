defmodule TheJudgement.Accounts.User do
  use Ecto.Schema
  import Ecto.Changeset

  schema "users" do
    field :username, :string
    field :email, :string
    field :password_hash, :string

    field :followers_count, :integer, default: 0
    field :following_count, :integer, default: 0
    field :avatar_url, :string
    field :cover_url, :string
    field :private, :boolean, default: false

    field :role, Ecto.Enum, values: [:user, :admin, :superuser], default: :user
    field :banned_at, :utc_datetime
    field :banned_reason, :string

    field :password, :string, virtual: true
    field :password_confirmation, :string, virtual: true

    timestamps(type: :utc_datetime)
  end

  def admin?(%__MODULE__{role: role}), do: role in [:admin, :superuser]
  def admin?(_), do: false

  def superuser?(%__MODULE__{role: :superuser}), do: true
  def superuser?(_), do: false

  def banned?(%__MODULE__{banned_at: nil}), do: false
  def banned?(%__MODULE__{banned_at: %DateTime{}}), do: true
  def banned?(_), do: false

  def registration_changeset(user, attrs) do
    user
    |> cast(attrs, [:username, :email, :password, :password_confirmation])
    |> validate_required([:username, :email, :password], message: "không được để trống")
    |> validate_format(:username, ~r/^[a-zA-Z0-9_]+$/,
      message: "chỉ được chứa chữ, số và dấu gạch dưới"
    )
    |> validate_length(:username,
      min: 1,
      max: 50,
      too_short: "phải có ít nhất 1 ký tự",
      too_long: "không được vượt quá 50 ký tự"
    )
    |> validate_format(:email, ~r/^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "không hợp lệ")
    |> validate_length(:password,
      min: 6,
      max: 64,
      too_short: "phải có ít nhất 6 ký tự",
      too_long: "không được vượt quá 64 ký tự"
    )
    |> validate_confirmation(:password, message: "không khớp")
    |> unique_constraint(:username, message: "đã được sử dụng")
    |> unique_constraint(:email, message: "đã được sử dụng")
    |> hash_password()
  end

  def email_changeset(user, attrs) do
    user
    |> cast(attrs, [:email])
    |> validate_required([:email], message: "không được để trống")
    |> validate_format(:email, ~r/^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "không hợp lệ")
    |> unique_constraint(:email, message: "đã được sử dụng")
  end

  def password_changeset(user, attrs) do
    user
    |> cast(attrs, [:password, :password_confirmation])
    |> validate_required([:password], message: "không được để trống")
    |> validate_length(:password,
      min: 6,
      max: 64,
      too_short: "phải có ít nhất 6 ký tự",
      too_long: "không được vượt quá 64 ký tự"
    )
    |> validate_confirmation(:password, message: "không khớp")
    |> hash_password()
  end

  def privacy_changeset(user, attrs) do
    user
    |> cast(attrs, [:private])
    |> validate_required([:private])
  end

  def role_changeset(user, attrs) do
    user
    |> cast(attrs, [:role])
    |> validate_required([:role], message: "không được để trống")
    |> validate_inclusion(:role, [:user, :admin, :superuser], message: "không hợp lệ")
  end

  def ban_changeset(user, attrs) do
    user
    |> cast(attrs, [:banned_at, :banned_reason])
    |> validate_length(:banned_reason, max: 255, too_long: "không được vượt quá 255 ký tự")
  end

  defp hash_password(%Ecto.Changeset{valid?: true, changes: %{password: password}} = changeset) do
    put_change(changeset, :password_hash, Argon2.hash_pwd_salt(password))
  end

  defp hash_password(changeset), do: changeset
end
