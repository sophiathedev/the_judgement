defmodule TheJudgement.Polls do
  @moduledoc """
  Polls context — quản lý tạo poll khi đăng bài, vote, và truy vấn vote của user.

  Schemas: `Poll`, `PollOption`, `PollVote`.
  Quyết định:
  - 1 user × 1 poll (unique constraint trên `(poll_id, user_id)`)
  - Vote không đổi được
  - Author không vote được poll của mình
  - Sau khi `closes_at`, không nhận thêm vote
  - Pre-vote: ẩn `votes_count`/`percentage` (xử lý ở JSON layer)
  """
  import Ecto.Query

  alias TheJudgement.Repo
  alias TheJudgement.Polls.Poll
  alias TheJudgement.Polls.PollOption
  alias TheJudgement.Polls.PollVote

  # 1h, 6h, 1d, 3d, 7d
  @allowed_durations [3600, 21600, 86400, 259_200, 604_800]

  def allowed_durations, do: @allowed_durations

  # ─── Tạo poll trong transaction của create_post ─────────────────────────────

  @doc """
  Gọi từ `Posts.create_post/2` transaction. `attrs` có thể nil (post không có poll).

  Trả `{:ok, poll}` (hoặc `{:ok, nil}` nếu không có poll), hoặc rollback changeset.
  """
  def create_for_post(_post, nil), do: {:ok, nil}

  def create_for_post(post, %{} = attrs) do
    duration = parse_duration(attrs["duration_seconds"])

    cond do
      duration not in @allowed_durations ->
        {:error, invalid_duration_changeset()}

      true ->
        now = DateTime.utc_now() |> DateTime.truncate(:second)
        closes_at = DateTime.add(now, duration, :second)

        options_attrs =
          (attrs["options"] || [])
          |> Enum.with_index()
          |> Enum.map(fn {opt, idx} ->
            %{"position" => idx, "body" => Map.get(opt, "body", "")}
          end)

        poll_attrs = %{
          "post_id" => post.id,
          "closes_at" => closes_at,
          "options" => options_attrs
        }

        %Poll{}
        |> Poll.changeset(poll_attrs)
        |> Repo.insert()
    end
  end

  defp parse_duration(n) when is_integer(n), do: n
  defp parse_duration(n) when is_binary(n), do: String.to_integer(n)
  defp parse_duration(_), do: nil

  defp invalid_duration_changeset do
    %Poll{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:duration_seconds, "không hợp lệ")
  end

  # ─── Vote ───────────────────────────────────────────────────────────────────

  @doc """
  Vote một option của poll. Errors:
  - `:not_found` — poll/option không tồn tại hoặc option không thuộc poll
  - `:poll_closed` — `closes_at` đã qua
  - `:forbidden` — user là author của post chứa poll
  - `:already_voted` — user đã vote rồi
  """
  def vote(user, poll_id, option_id) do
    with {pid, ""} <- normalize_id(poll_id),
         {oid, ""} <- normalize_id(option_id),
         %Poll{} = poll <- Repo.get(Poll, pid) |> Repo.preload([:options, :post]) do
      now = DateTime.utc_now()

      cond do
        DateTime.compare(poll.closes_at, now) != :gt ->
          {:error, :poll_closed}

        poll.post.user_id == user.id ->
          {:error, :forbidden}

        not Enum.any?(poll.options, &(&1.id == oid)) ->
          {:error, :not_found}

        true ->
          do_vote(user, poll, oid)
      end
    else
      _ -> {:error, :not_found}
    end
  end

  defp do_vote(user, poll, option_id) do
    Repo.transaction(fn ->
      vote_changeset =
        PollVote.changeset(%PollVote{}, %{
          poll_id: poll.id,
          option_id: option_id,
          user_id: user.id
        })

      case Repo.insert(vote_changeset) do
        {:ok, _vote} ->
          Repo.update_all(
            from(o in PollOption, where: o.id == ^option_id),
            inc: [votes_count: 1]
          )

          Repo.update_all(
            from(p in Poll, where: p.id == ^poll.id),
            inc: [total_votes: 1]
          )

          Repo.get!(Poll, poll.id) |> Repo.preload([:options, :post])

        {:error, %Ecto.Changeset{errors: errors}} ->
          # Unique violation trên (poll_id, user_id)
          if Keyword.has_key?(errors, :poll_id) or
               Keyword.has_key?(errors, :user_id) do
            Repo.rollback(:already_voted)
          else
            Repo.rollback(:already_voted)
          end
      end
    end)
  end

  # ─── My votes (batch, cho feed) ─────────────────────────────────────────────

  @doc """
  Trả về `%{poll_id => option_id}` cho mọi poll_id trong `poll_ids` mà user đã vote.
  """
  def my_votes(nil, _poll_ids), do: %{}
  def my_votes(_user, []), do: %{}

  def my_votes(user, poll_ids) do
    PollVote
    |> where([v], v.user_id == ^user.id and v.poll_id in ^poll_ids)
    |> select([v], {v.poll_id, v.option_id})
    |> Repo.all()
    |> Map.new()
  end

  # ─── Helpers ─────────────────────────────────────────────────────────────────

  defp normalize_id(id) when is_integer(id), do: {id, ""}
  defp normalize_id(id) when is_binary(id), do: Integer.parse(id)
  defp normalize_id(_), do: :error
end
