defmodule TheJudgement.Follows do
  @moduledoc """
  Follows context — quản lý quan hệ theo dõi giữa user.

  - 1 follower × 1 followed = 1 row (unique)
  - Không tự follow chính mình (check trong changeset)
  - Denormalized counts: `users.followers_count`, `users.following_count`
  """
  import Ecto.Query

  alias TheJudgement.Repo
  alias TheJudgement.Accounts.User
  alias TheJudgement.Follows.Follow
  alias TheJudgement.Notifications

  @doc """
  Tạo follow. Trả `{:ok, %Follow{}}` hoặc:
  - `{:error, :forbidden}` khi follow chính mình
  - `{:error, :already_following}` khi đã follow rồi
  - `{:error, changeset}` khi lỗi khác
  """
  def follow(%User{id: same_id}, %User{id: same_id}), do: {:error, :forbidden}

  def follow(%User{id: follower_id}, %User{id: followed_id}) do
    result =
      Repo.transaction(fn ->
        changeset =
          Follow.changeset(%Follow{}, %{
            follower_id: follower_id,
            followed_id: followed_id
          })

        case Repo.insert(changeset) do
          {:ok, follow} ->
            {_, _} =
              Repo.update_all(
                from(u in User, where: u.id == ^followed_id),
                inc: [followers_count: 1]
              )

            {_, _} =
              Repo.update_all(
                from(u in User, where: u.id == ^follower_id),
                inc: [following_count: 1]
              )

            follow

          {:error, %Ecto.Changeset{errors: errors}} ->
            cond do
              Keyword.has_key?(errors, :follower_id) ->
                Repo.rollback(:already_following)

              true ->
                Repo.rollback(:already_following)
            end
        end
      end)

    case result do
      {:ok, _follow} = ok ->
        Notifications.emit("follow", %{
          recipient_id: followed_id,
          actor_id: follower_id,
          target_type: "user",
          target_id: followed_id
        })

        ok

      other ->
        other
    end
  end

  @doc """
  Bỏ follow. Trả `{:ok, :unfollowed}` hoặc `{:error, :not_following}`.
  """
  def unfollow(%User{id: same_id}, %User{id: same_id}), do: {:error, :forbidden}

  def unfollow(%User{id: follower_id}, %User{id: followed_id}) do
    Repo.transaction(fn ->
      query =
        from f in Follow,
          where: f.follower_id == ^follower_id and f.followed_id == ^followed_id

      case Repo.delete_all(query) do
        {0, _} ->
          Repo.rollback(:not_following)

        {_n, _} ->
          {_, _} =
            Repo.update_all(
              from(u in User, where: u.id == ^followed_id and u.followers_count > 0),
              inc: [followers_count: -1]
            )

          {_, _} =
            Repo.update_all(
              from(u in User, where: u.id == ^follower_id and u.following_count > 0),
              inc: [following_count: -1]
            )

          :unfollowed
      end
    end)
  end

  @doc """
  Kiểm tra `follower` có đang follow `followed` không.
  Trả `false` nếu một trong hai là nil.
  """
  def following?(nil, _), do: false
  def following?(_, nil), do: false

  def following?(%User{id: follower_id}, %User{id: followed_id}) do
    Repo.exists?(
      from f in Follow,
        where: f.follower_id == ^follower_id and f.followed_id == ^followed_id
    )
  end

  @doc """
  Danh sách người theo dõi `target`. Trả list of `%{user, followed_by_me}`.

  `viewer` có thể nil (anonymous) → `followed_by_me` luôn false.
  """
  def list_followers(%User{} = target, viewer, opts \\ []) do
    relationship_query(:followers, target, viewer, opts) |> Repo.all()
  end

  @doc """
  Danh sách người mà `target` đang theo dõi.
  """
  def list_following(%User{} = target, viewer, opts \\ []) do
    relationship_query(:following, target, viewer, opts) |> Repo.all()
  end

  defp relationship_query(direction, %User{id: target_id}, viewer, opts) do
    limit = Keyword.get(opts, :limit, 50)
    viewer_id = if viewer, do: viewer.id, else: -1

    base =
      case direction do
        :followers ->
          from(f in Follow,
            join: u in User, on: u.id == f.follower_id,
            where: f.followed_id == ^target_id
          )

        :following ->
          from(f in Follow,
            join: u in User, on: u.id == f.followed_id,
            where: f.follower_id == ^target_id
          )
      end

    from([f, u] in base,
      left_join: vf in Follow,
      on: vf.follower_id == ^viewer_id and vf.followed_id == u.id,
      order_by: [desc: f.inserted_at, desc: u.id],
      limit: ^limit,
      select: %{user: u, followed_by_me: not is_nil(vf.id)}
    )
  end
end
