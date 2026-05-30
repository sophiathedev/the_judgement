defmodule TheJudgement.Accounts do
  import Ecto.Query
  import Ecto.Changeset

  alias TheJudgement.Repo
  alias TheJudgement.Accounts.User
  alias TheJudgement.Follows.Follow
  alias TheJudgement.Posts.Post

  @image_allowed_ext ~w(.jpg .jpeg .png .webp .gif)
  @image_allowed_mime ~w(image/jpeg image/png image/webp image/gif)
  @avatar_max_bytes 5 * 1024 * 1024
  @cover_max_bytes 8 * 1024 * 1024

  defp upload_dir(subdir) do
    Path.join([:code.priv_dir(:the_judgement), "static", "uploads", subdir])
  end

  def register_user(attrs) do
    %User{}
    |> User.registration_changeset(attrs)
    |> Repo.insert()
  end

  def get_user(id), do: Repo.get(User, id)

  def get_user_by_email(email), do: Repo.get_by(User, email: email)

  def get_user_by_username(username), do: Repo.get_by(User, username: username)

  def list_follow_suggestions(%User{id: user_id}, limit \\ 3) do
    followed_ids =
      from f in Follow,
        where: f.follower_id == ^user_id,
        select: f.followed_id

    mutual_counts =
      from mine in Follow,
        join: mutual in Follow,
        on: mutual.follower_id == mine.followed_id,
        where: mine.follower_id == ^user_id,
        group_by: mutual.followed_id,
        select: %{
          user_id: mutual.followed_id,
          count: count(mutual.follower_id, :distinct)
        }

    current_hashtags =
      from p in Post,
        join: ph in "post_hashtags",
        on: ph.post_id == p.id,
        where: p.user_id == ^user_id and p.is_draft == false,
        select: ph.hashtag_id

    shared_hashtag_counts =
      from p in Post,
        join: ph in "post_hashtags",
        on: ph.post_id == p.id,
        where: p.is_draft == false and ph.hashtag_id in subquery(current_hashtags),
        group_by: p.user_id,
        select: %{
          user_id: p.user_id,
          count: count(ph.hashtag_id, :distinct)
        }

    User
    |> where([u], u.id != ^user_id and u.id not in subquery(followed_ids))
    |> join(:left, [u], mutual in subquery(mutual_counts), on: mutual.user_id == u.id)
    |> join(:left, [u, mutual], shared in subquery(shared_hashtag_counts),
      on: shared.user_id == u.id
    )
    |> order_by([u, mutual, shared],
      desc: fragment("COALESCE(?, 0)", mutual.count),
      desc: fragment("COALESCE(?, 0)", shared.count),
      desc: u.followers_count,
      asc: u.id
    )
    |> limit(^limit)
    |> select([u, mutual, shared], %{
      user: u,
      mutual_count: type(fragment("COALESCE(?, 0)", mutual.count), :integer),
      shared_hashtags_count: type(fragment("COALESCE(?, 0)", shared.count), :integer)
    })
    |> Repo.all()
  end

  def search_users(q, viewer, opts \\ []) when is_binary(q) do
    trimmed = String.trim(q)
    limit = min(Keyword.get(opts, :limit, 30), 50)
    viewer_id = if viewer, do: viewer.id, else: -1

    if trimmed == "" do
      []
    else
      pattern = "%#{escape_like(trimmed)}%"

      from(u in User,
        left_join: f in Follow,
          on: f.follower_id == ^viewer_id and f.followed_id == u.id,
        where: ilike(u.username, ^pattern),
        order_by: [desc: u.followers_count, asc: u.id],
        limit: ^limit,
        select: %{user: u, followed_by_me: not is_nil(f.id)}
      )
      |> Repo.all()
    end
  end

  defp escape_like(s),
    do:
      s
      |> String.replace("\\", "\\\\")
      |> String.replace("%", "\\%")
      |> String.replace("_", "\\_")

  def authenticate_user(login, password) do
    user = get_user_by_login(login)

    cond do
      is_nil(user) ->
        Argon2.no_user_verify()
        {:error, :invalid_credentials}

      not Argon2.verify_pass(password, user.password_hash) ->
        {:error, :invalid_credentials}

      User.banned?(user) ->
        {:error, :banned}

      true ->
        {:ok, user}
    end
  end

  defp get_user_by_login(login) do
    if String.contains?(login, "@"),
      do: Repo.get_by(User, email: login),
      else: Repo.get_by(User, username: login)
  end

  # ─── Image uploads (avatar / cover) ───────────────────────────────────────────

  @doc """
  Upload + cập nhật avatar (max 5MB). Trả `{:ok, %User{}}` hoặc error atom.
  """
  def update_avatar(%User{} = user, %Plug.Upload{} = upload) do
    update_image(user, upload,
      field: :avatar_url,
      subdir: "avatars",
      max_bytes: @avatar_max_bytes,
      too_large: :avatar_too_large,
      invalid_type: :invalid_avatar_type,
      invalid: :invalid_avatar
    )
  end

  @doc """
  Upload + cập nhật cover (max 8MB). Trả `{:ok, %User{}}` hoặc error atom.
  """
  def update_cover(%User{} = user, %Plug.Upload{} = upload) do
    update_image(user, upload,
      field: :cover_url,
      subdir: "covers",
      max_bytes: @cover_max_bytes,
      too_large: :cover_too_large,
      invalid_type: :invalid_cover_type,
      invalid: :invalid_cover
    )
  end

  defp update_image(%User{} = user, %Plug.Upload{} = upload, opts) do
    field = Keyword.fetch!(opts, :field)
    subdir = Keyword.fetch!(opts, :subdir)

    with :ok <- validate_image(upload, opts),
         {:ok, filename} <- save_image_file(user, upload, subdir, opts) do
      old_url = Map.get(user, field)
      new_url = "/uploads/#{subdir}/#{filename}"

      result =
        user
        |> change(%{field => new_url})
        |> Repo.update()

      case result do
        {:ok, updated} ->
          maybe_delete_old_image(old_url, new_url, subdir)
          {:ok, updated}

        {:error, _} = err ->
          File.rm(Path.join(upload_dir(subdir), filename))
          err
      end
    end
  end

  defp validate_image(%Plug.Upload{} = upload, opts) do
    max_bytes = Keyword.fetch!(opts, :max_bytes)
    ext = upload.filename |> Path.extname() |> String.downcase()

    cond do
      not File.exists?(upload.path) ->
        {:error, Keyword.fetch!(opts, :invalid)}

      File.stat!(upload.path).size > max_bytes ->
        {:error, Keyword.fetch!(opts, :too_large)}

      ext not in @image_allowed_ext or
          (is_binary(upload.content_type) and upload.content_type not in @image_allowed_mime) ->
        {:error, Keyword.fetch!(opts, :invalid_type)}

      true ->
        :ok
    end
  end

  defp save_image_file(%User{id: user_id}, %Plug.Upload{} = upload, subdir, opts) do
    ext = upload.filename |> Path.extname() |> String.downcase()
    dir = upload_dir(subdir)
    File.mkdir_p!(dir)

    filename = "#{user_id}_#{:erlang.system_time(:millisecond)}_#{random_suffix()}#{ext}"
    dest = Path.join(dir, filename)

    case File.cp(upload.path, dest) do
      :ok -> {:ok, filename}
      {:error, _} -> {:error, Keyword.fetch!(opts, :invalid)}
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.url_encode64(padding: false)
  end

  defp maybe_delete_old_image(nil, _new_url, _subdir), do: :ok
  defp maybe_delete_old_image(same, same, _subdir), do: :ok

  defp maybe_delete_old_image(old_url, _new_url, subdir) do
    case Path.basename(old_url) do
      "" -> :ok
      basename -> File.rm(Path.join(upload_dir(subdir), basename))
    end

    :ok
  end

  # ─── Settings ────────────────────────────────────────────────────────────────

  def update_email(%User{} = user, attrs) do
    user
    |> User.email_changeset(attrs)
    |> Repo.update()
  end

  def update_privacy(%User{} = user, attrs) do
    user
    |> User.privacy_changeset(attrs)
    |> Repo.update()
  end

  @doc """
  Đổi mật khẩu. Yêu cầu khớp `current_password`.

  Trả `{:ok, user}` | `{:error, :invalid_current_password}` | `{:error, %Changeset{}}`.
  """
  def change_password(%User{} = user, current_password, attrs)
      when is_binary(current_password) do
    if Argon2.verify_pass(current_password, user.password_hash) do
      user
      |> User.password_changeset(attrs)
      |> Repo.update()
    else
      Argon2.no_user_verify()
      {:error, :invalid_current_password}
    end
  end

  def change_password(_user, _current, _attrs), do: {:error, :invalid_current_password}
end
