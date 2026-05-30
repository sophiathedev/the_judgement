defmodule TheJudgement.Admin do
  @moduledoc """
  Context cho hệ thống quản trị: quản lý user, post, comment, dashboard.

  Tất cả các function trong đây giả định caller đã đi qua pipeline kiểm tra role
  (`TheJudgement.Auth.RequireRole`) — không tự kiểm tra quyền ở tầng context.
  """
  import Ecto.Query

  alias TheJudgement.Repo
  alias TheJudgement.Accounts.User
  alias TheJudgement.Posts.Post
  alias TheJudgement.Posts.Comment

  @default_limit 20
  @max_limit 100

  # ─── Users ─────────────────────────────────────────────────────────────────────

  @doc """
  Danh sách user kèm filter:

    * `:role`     — `"user" | "admin" | "superuser"`
    * `:status`   — `"banned" | "active"`
    * `:q`        — search theo username/email (ilike)
    * `:limit`    — default 20, max 100
    * `:before_id` — cursor (id descending)
  """
  def list_users(params \\ %{}) do
    limit = clamp_limit(params["limit"] || params[:limit])
    before_id = params["before_id"] || params[:before_id]

    User
    |> filter_role(params["role"] || params[:role])
    |> filter_status(params["status"] || params[:status])
    |> filter_search(params["q"] || params[:q])
    |> maybe_before(before_id)
    |> order_by([u], desc: u.id)
    |> limit(^limit)
    |> Repo.all()
  end

  defp filter_role(query, nil), do: query
  defp filter_role(query, ""), do: query

  defp filter_role(query, role) when is_binary(role) do
    case Enum.find([:user, :admin, :superuser], &(Atom.to_string(&1) == role)) do
      nil -> query
      atom -> where(query, [u], u.role == ^atom)
    end
  end

  defp filter_status(query, "banned"), do: where(query, [u], not is_nil(u.banned_at))
  defp filter_status(query, "active"), do: where(query, [u], is_nil(u.banned_at))
  defp filter_status(query, _), do: query

  defp filter_search(query, nil), do: query
  defp filter_search(query, ""), do: query

  defp filter_search(query, q) when is_binary(q) do
    pattern = "%#{escape_like(String.trim(q))}%"
    where(query, [u], ilike(u.username, ^pattern) or ilike(u.email, ^pattern))
  end

  def get_user!(id), do: Repo.get!(User, id)
  def get_user(id), do: Repo.get(User, id)

  @doc """
  Ban user. `actor` = admin thực hiện hành động (lưu vào log nếu cần ở tương lai).
  Không cho ban superuser, không cho admin tự ban chính mình.
  """
  def ban_user(%User{} = user, %User{} = actor, reason) do
    cond do
      user.id == actor.id ->
        {:error, :cannot_ban_self}

      User.superuser?(user) ->
        {:error, :cannot_ban_superuser}

      true ->
        now = DateTime.utc_now() |> DateTime.truncate(:second)

        user
        |> User.ban_changeset(%{banned_at: now, banned_reason: reason})
        |> Repo.update()
    end
  end

  def unban_user(%User{} = user) do
    user
    |> User.ban_changeset(%{banned_at: nil, banned_reason: nil})
    |> Repo.update()
  end

  @doc """
  Đổi role. Chỉ superuser được gọi (kiểm tra ở pipeline router).
  Không cho phép tự hạ role chính mình nếu là superuser duy nhất.
  """
  def update_user_role(%User{} = user, %User{} = actor, new_role) when is_binary(new_role) do
    with {:ok, role_atom} <- parse_role(new_role) do
      cond do
        user.id == actor.id and User.superuser?(user) and role_atom != :superuser and
            only_superuser?(user) ->
          {:error, :last_superuser}

        true ->
          user
          |> User.role_changeset(%{role: role_atom})
          |> Repo.update()
      end
    end
  end

  defp parse_role(role) when role in ["user", "admin", "superuser"],
    do: {:ok, String.to_existing_atom(role)}

  defp parse_role(_), do: {:error, :invalid_role}

  defp only_superuser?(%User{id: id}) do
    count =
      User
      |> where([u], u.role == :superuser and u.id != ^id)
      |> Repo.aggregate(:count, :id)

    count == 0
  end

  # ─── Posts ─────────────────────────────────────────────────────────────────────

  @doc """
  Danh sách post (gồm cả deleted). Filter:

    * `:status` — `"all" | "active" | "deleted"` (default `"all"`)
    * `:user_id`
    * `:q` — search trong body
    * `:limit`, `:before_id`
  """
  def list_posts(params \\ %{}) do
    limit = clamp_limit(params["limit"] || params[:limit])
    before_id = params["before_id"] || params[:before_id]

    Post
    |> filter_post_status(params["status"] || params[:status] || "all")
    |> filter_post_user(params["user_id"] || params[:user_id])
    |> filter_post_search(params["q"] || params[:q])
    |> maybe_before(before_id)
    |> order_by([p], desc: p.id)
    |> limit(^limit)
    |> Repo.all()
    |> Repo.preload([:user, :hashtags, :media])
  end

  defp filter_post_status(query, "active"), do: where(query, [p], is_nil(p.deleted_at))
  defp filter_post_status(query, "deleted"), do: where(query, [p], not is_nil(p.deleted_at))
  defp filter_post_status(query, _), do: query

  defp filter_post_user(query, nil), do: query
  defp filter_post_user(query, ""), do: query

  defp filter_post_user(query, user_id) do
    case to_integer(user_id) do
      {:ok, id} -> where(query, [p], p.user_id == ^id)
      _ -> query
    end
  end

  defp filter_post_search(query, nil), do: query
  defp filter_post_search(query, ""), do: query

  defp filter_post_search(query, q) when is_binary(q) do
    pattern = "%#{escape_like(String.trim(q))}%"
    where(query, [p], ilike(p.body, ^pattern))
  end

  def get_post!(id), do: Repo.get!(Post, id)

  def soft_delete_post(%Post{} = post, %User{} = actor, reason) do
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    post
    |> Ecto.Changeset.change(%{
      deleted_at: now,
      deleted_reason: reason,
      deleted_by_id: actor.id
    })
    |> Repo.update()
  end

  def restore_post(%Post{} = post) do
    post
    |> Ecto.Changeset.change(%{deleted_at: nil, deleted_reason: nil, deleted_by_id: nil})
    |> Repo.update()
  end

  # ─── Comments ──────────────────────────────────────────────────────────────────

  def list_comments(params \\ %{}) do
    limit = clamp_limit(params["limit"] || params[:limit])
    before_id = params["before_id"] || params[:before_id]

    Comment
    |> filter_comment_status(params["status"] || params[:status] || "all")
    |> filter_comment_post(params["post_id"] || params[:post_id])
    |> maybe_before(before_id)
    |> order_by([c], desc: c.id)
    |> limit(^limit)
    |> Repo.all()
    |> Repo.preload([:user, :post])
  end

  defp filter_comment_status(query, "active"), do: where(query, [c], is_nil(c.deleted_at))
  defp filter_comment_status(query, "deleted"), do: where(query, [c], not is_nil(c.deleted_at))
  defp filter_comment_status(query, _), do: query

  defp filter_comment_post(query, nil), do: query
  defp filter_comment_post(query, ""), do: query

  defp filter_comment_post(query, post_id) do
    case to_integer(post_id) do
      {:ok, id} -> where(query, [c], c.post_id == ^id)
      _ -> query
    end
  end

  def get_comment!(id), do: Repo.get!(Comment, id)

  def soft_delete_comment(%Comment{} = comment, %User{} = actor, reason) do
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    comment
    |> Ecto.Changeset.change(%{
      deleted_at: now,
      deleted_reason: reason,
      deleted_by_id: actor.id
    })
    |> Repo.update()
  end

  def restore_comment(%Comment{} = comment) do
    comment
    |> Ecto.Changeset.change(%{deleted_at: nil, deleted_reason: nil, deleted_by_id: nil})
    |> Repo.update()
  end

  # ─── Dashboard ────────────────────────────────────────────────────────────────

  def dashboard_stats do
    start_of_today =
      DateTime.utc_now()
      |> DateTime.to_date()
      |> DateTime.new!(~T[00:00:00])

    %{
      users: %{
        total: Repo.aggregate(User, :count, :id),
        banned: User |> where([u], not is_nil(u.banned_at)) |> Repo.aggregate(:count, :id),
        admin:
          User
          |> where([u], u.role in [:admin, :superuser])
          |> Repo.aggregate(:count, :id),
        new_today:
          User
          |> where([u], u.inserted_at >= ^start_of_today)
          |> Repo.aggregate(:count, :id)
      },
      posts: %{
        total: Post |> where([p], is_nil(p.deleted_at)) |> Repo.aggregate(:count, :id),
        deleted: Post |> where([p], not is_nil(p.deleted_at)) |> Repo.aggregate(:count, :id),
        new_today:
          Post
          |> where([p], p.inserted_at >= ^start_of_today and is_nil(p.deleted_at))
          |> Repo.aggregate(:count, :id)
      },
      comments: %{
        total: Comment |> where([c], is_nil(c.deleted_at)) |> Repo.aggregate(:count, :id),
        deleted: Comment |> where([c], not is_nil(c.deleted_at)) |> Repo.aggregate(:count, :id),
        new_today:
          Comment
          |> where([c], c.inserted_at >= ^start_of_today and is_nil(c.deleted_at))
          |> Repo.aggregate(:count, :id)
      }
    }
  end

  # ─── Helpers ──────────────────────────────────────────────────────────────────

  defp clamp_limit(nil), do: @default_limit

  defp clamp_limit(n) when is_integer(n) and n > 0, do: min(n, @max_limit)

  defp clamp_limit(n) when is_binary(n) do
    case Integer.parse(n) do
      {int, ""} when int > 0 -> min(int, @max_limit)
      _ -> @default_limit
    end
  end

  defp clamp_limit(_), do: @default_limit

  defp maybe_before(query, nil), do: query
  defp maybe_before(query, ""), do: query

  defp maybe_before(query, id) when is_integer(id), do: where(query, [x], x.id < ^id)

  defp maybe_before(query, id) when is_binary(id) do
    case Integer.parse(id) do
      {int, ""} -> where(query, [x], x.id < ^int)
      _ -> query
    end
  end

  defp to_integer(n) when is_integer(n), do: {:ok, n}

  defp to_integer(n) when is_binary(n) do
    case Integer.parse(n) do
      {int, ""} -> {:ok, int}
      _ -> :error
    end
  end

  defp to_integer(_), do: :error

  defp escape_like(s),
    do:
      s
      |> String.replace("\\", "\\\\")
      |> String.replace("%", "\\%")
      |> String.replace("_", "\\_")
end
