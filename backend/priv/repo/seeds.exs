# Script for populating the database. You can run it as:
#
#     mix run priv/repo/seeds.exs
#
# Large local performance seed:
#
#     SEED_USERS=5000 SEED_POSTS=200000 SEED_POLL_RATIO=30 mix run priv/repo/seeds.exs
#
# Defaults are intentionally big enough for feed/profile performance testing while
# still practical on a local laptop. The script deletes only previous generated
# data with the configured prefix before creating fresh data.

import Ecto.Query

alias TheJudgement.Accounts.User
alias TheJudgement.Follows.Follow
alias TheJudgement.Polls.{Poll, PollOption, PollVote}
alias TheJudgement.Posts.{Comment, Hashtag, Like, Post}
alias TheJudgement.Repo

prefix = System.get_env("SEED_PREFIX", "perf")
user_count = System.get_env("SEED_USERS", "2000") |> String.to_integer()
post_count = System.get_env("SEED_POSTS", "80000") |> String.to_integer()
poll_ratio = System.get_env("SEED_POLL_RATIO", "25") |> String.to_integer()
draft_ratio = System.get_env("SEED_DRAFT_RATIO", "2") |> String.to_integer()
max_poll_votes = System.get_env("SEED_MAX_POLL_VOTES", "35") |> String.to_integer()
likes_per_post = System.get_env("SEED_LIKES_PER_POST", "6") |> String.to_integer()
comments_per_post = System.get_env("SEED_COMMENTS_PER_POST", "2") |> String.to_integer()
follows_per_user = System.get_env("SEED_FOLLOWS_PER_USER", "24") |> String.to_integer()
chunk_size = System.get_env("SEED_CHUNK_SIZE", "2000") |> String.to_integer()

now = DateTime.utc_now() |> DateTime.truncate(:second)

IO.puts("""

Seeding performance data:
  prefix: #{prefix}
  users: #{user_count}
  posts: #{post_count}
  poll ratio: #{poll_ratio}%
  draft ratio: #{draft_ratio}%
  likes/post target: #{likes_per_post}
  comments/post target: #{comments_per_post}
  follows/user target: #{follows_per_user}
""")

defmodule SeedData do
  import Ecto.Query

  alias TheJudgement.Accounts.User
  alias TheJudgement.Follows.Follow
  alias TheJudgement.Polls.{Poll, PollOption, PollVote}
  alias TheJudgement.Posts.{Comment, Hashtag, Like, Post}
  alias TheJudgement.Repo

  @topics ~w(elixir phoenix nextjs social performance benchmark poll realtime feed api postgres ecto ui darkmode vietnam tech product)
  @adjectives ~w(nhanh cham chat luong on dinh bat ngo thu vi thuc te huu ich tranh cai ro rang)
  @openers [
    "Dang test feed voi nhieu du lieu",
    "Mot goc nhin ve hieu nang he thong",
    "Neu phai scale profile page hom nay",
    "Ban nghi sao ve trai nghiem nay",
    "Ghi chu nhanh khi benchmark local",
    "Thread nay de kiem tra render va pagination",
    "Post dai hon binh thuong de test layout va wrapping",
    "Du lieu mau co hashtag mention va link"
  ]
  @poll_sets [
    ["Rat tot", "Tam on", "Can cai thien", "Khong chac"],
    ["Elixir", "Next.js", "Postgres", "Redis"],
    ["Hom nay", "Tuan nay", "Thang nay"],
    ["Dong y", "Phan van", "Khong dong y"],
    ["Nhanh hon", "On dinh hon", "De debug hon", "It loi hon"]
  ]

  def reset_generated!(prefix) do
    username_pattern = "#{prefix}_user_%"
    hashtag_pattern = "#{prefix}_%"

    generated_user_ids =
      User
      |> where([u], like(u.username, ^username_pattern))
      |> select([u], u.id)
      |> Repo.all()

    generated_post_ids =
      Post
      |> where([p], p.user_id in ^generated_user_ids)
      |> select([p], p.id)
      |> Repo.all()

    generated_comment_ids =
      Comment
      |> where([c], c.post_id in ^generated_post_ids)
      |> select([c], c.id)
      |> Repo.all()

    generated_poll_ids =
      Poll
      |> where([p], p.post_id in ^generated_post_ids)
      |> select([p], p.id)
      |> Repo.all()

    Repo.transaction(fn ->
      if generated_poll_ids != [] do
        Repo.delete_all(from(v in PollVote, where: v.poll_id in ^generated_poll_ids))
      end

      if generated_comment_ids != [] do
        Repo.delete_all(
          from(l in Like,
            where: l.likable_type == "comment" and l.likable_id in ^generated_comment_ids
          )
        )
      end

      if generated_post_ids != [] do
        Repo.delete_all(
          from(l in Like, where: l.likable_type == "post" and l.likable_id in ^generated_post_ids)
        )
      end

      if generated_user_ids != [] do
        Repo.delete_all(
          from(f in Follow,
            where: f.follower_id in ^generated_user_ids or f.followed_id in ^generated_user_ids
          )
        )
      end

      if generated_post_ids != [] do
        Repo.delete_all(from(ph in "post_hashtags", where: ph.post_id in ^generated_post_ids))
        Repo.delete_all(from(c in Comment, where: c.post_id in ^generated_post_ids))
        Repo.delete_all(from(p in Poll, where: p.post_id in ^generated_post_ids))
        Repo.delete_all(from(p in Post, where: p.id in ^generated_post_ids))
      end

      Repo.delete_all(from(h in Hashtag, where: like(h.name, ^hashtag_pattern)))
      Repo.delete_all(from(u in User, where: u.id in ^generated_user_ids))
    end)
  end

  def insert_users!(prefix, count, now, chunk_size) do
    password_hash = Argon2.hash_pwd_salt("password123")

    1..count
    |> Stream.map(fn index ->
      username = username(prefix, index)

      %{
        username: username,
        email: "#{username}@example.test",
        password_hash: password_hash,
        followers_count: 0,
        following_count: 0,
        inserted_at: now,
        updated_at: now
      }
    end)
    |> insert_chunks(User, chunk_size)

    User
    |> where([u], like(u.username, ^"#{prefix}_user_%"))
    |> order_by([u], asc: u.id)
    |> select([u], %{id: u.id, username: u.username})
    |> Repo.all()
  end

  def insert_hashtags!(prefix, now, chunk_size) do
    hashtags =
      for topic <- @topics do
        %{name: "#{prefix}_#{topic}", posts_count: 0, inserted_at: now, updated_at: now}
      end

    hashtags
    |> insert_chunks(Hashtag, chunk_size)

    Hashtag
    |> where([h], like(h.name, ^"#{prefix}_%"))
    |> order_by([h], asc: h.id)
    |> select([h], %{id: h.id, name: h.name})
    |> Repo.all()
  end

  def insert_posts!(users, count, prefix, now, draft_ratio, chunk_size) do
    user_count = length(users)

    1..count
    |> Stream.map(fn index ->
      user = Enum.at(users, rem(index - 1, user_count))
      minutes_ago = rem(index * 7, 60 * 24 * 45)
      is_draft = rem(index, 100) < draft_ratio
      published_at = if is_draft, do: nil, else: DateTime.add(now, -minutes_ago, :minute)

      %{
        body: post_body(prefix, index, user.username),
        user_id: user.id,
        is_draft: is_draft,
        published_at: published_at,
        likes_count: 0,
        comments_count: 0,
        inserted_at: DateTime.add(now, -minutes_ago, :minute),
        updated_at: now
      }
    end)
    |> insert_chunks(Post, chunk_size)

    Post
    |> where([p], p.user_id in ^Enum.map(users, & &1.id))
    |> order_by([p], asc: p.id)
    |> select([p], %{id: p.id, user_id: p.user_id, is_draft: p.is_draft})
    |> Repo.all()
  end

  def insert_post_hashtags!(posts, hashtags, chunk_size) do
    hashtag_count = length(hashtags)

    posts
    |> Stream.reject(& &1.is_draft)
    |> Stream.flat_map(fn post ->
      count = 1 + rem(post.id, 3)

      0..(count - 1)
      |> Enum.map(fn offset ->
        hashtag = Enum.at(hashtags, rem(post.id + offset, hashtag_count))
        %{post_id: post.id, hashtag_id: hashtag.id}
      end)
    end)
    |> insert_chunks("post_hashtags", chunk_size, on_conflict: :nothing)

    refresh_hashtag_counts!(hashtags)
  end

  def insert_polls!(posts, now, poll_ratio, max_votes, users, chunk_size) do
    poll_posts =
      posts
      |> Enum.reject(& &1.is_draft)
      |> Enum.with_index()
      |> Enum.filter(fn {_post, index} -> rem(index, 100) < poll_ratio end)
      |> Enum.map(fn {post, _index} -> post end)

    poll_posts
    |> Stream.map(fn post ->
      %{
        post_id: post.id,
        closes_at: DateTime.add(now, 3600 * (1 + rem(post.id, 168)), :second),
        total_votes: 0,
        inserted_at: now,
        updated_at: now
      }
    end)
    |> insert_chunks(Poll, chunk_size)

    polls =
      Poll
      |> where([p], p.post_id in ^Enum.map(poll_posts, & &1.id))
      |> order_by([p], asc: p.id)
      |> select([p], %{id: p.id, post_id: p.post_id})
      |> Repo.all()

    insert_poll_options!(polls, now, chunk_size)

    options_by_poll_id =
      PollOption
      |> where([o], o.poll_id in ^Enum.map(polls, & &1.id))
      |> order_by([o], asc: o.poll_id, asc: o.position)
      |> select([o], %{id: o.id, poll_id: o.poll_id, position: o.position})
      |> Repo.all()
      |> Enum.group_by(& &1.poll_id)

    insert_poll_votes!(polls, options_by_poll_id, users, now, max_votes, chunk_size)
    refresh_poll_counts!(polls)

    polls
  end

  def insert_comments!(posts, users, comments_per_post, now, chunk_size) do
    if comments_per_post > 0 do
      public_posts = Enum.reject(posts, & &1.is_draft)
      user_count = length(users)

      public_posts
      |> Stream.flat_map(fn post ->
        1..comments_per_post
        |> Enum.map(fn offset ->
          user = Enum.at(users, rem(post.id + offset, user_count))

          %{
            post_id: post.id,
            parent_id: nil,
            user_id: user.id,
            body: "Binh luan seed #{offset} cho post #{post.id}: noi dung ngan de test thread.",
            likes_count: rem(post.id + offset, 12),
            inserted_at: DateTime.add(now, -(post.id + offset), :second),
            updated_at: now
          }
        end)
      end)
      |> insert_chunks(Comment, chunk_size)

      refresh_comment_counts!(public_posts)
    end
  end

  def insert_likes!(posts, users, likes_per_post, now, chunk_size) do
    if likes_per_post > 0 do
      public_posts = Enum.reject(posts, & &1.is_draft)
      user_count = length(users)

      public_posts
      |> Stream.flat_map(fn post ->
        1..likes_per_post
        |> Enum.reject(fn offset ->
          Enum.at(users, rem(post.id + offset, user_count)).id == post.user_id
        end)
        |> Enum.map(fn offset ->
          user = Enum.at(users, rem(post.id + offset, user_count))

          %{
            user_id: user.id,
            likable_type: "post",
            likable_id: post.id,
            inserted_at: now,
            updated_at: now
          }
        end)
      end)
      |> insert_chunks(Like, chunk_size, on_conflict: :nothing)

      refresh_like_counts!(public_posts)
    end
  end

  def insert_follows!(users, follows_per_user, now, chunk_size) do
    if follows_per_user > 0 do
      user_count = length(users)

      users
      |> Stream.flat_map(fn user ->
        1..follows_per_user
        |> Enum.map(fn offset ->
          followed = Enum.at(users, rem(user.id + offset, user_count))

          if followed.id == user.id do
            nil
          else
            %{
              follower_id: user.id,
              followed_id: followed.id,
              inserted_at: now,
              updated_at: now
            }
          end
        end)
        |> Enum.reject(&is_nil/1)
      end)
      |> insert_chunks(Follow, chunk_size, on_conflict: :nothing)

      refresh_follow_counts!(users)
    end
  end

  defp insert_poll_options!(polls, now, chunk_size) do
    polls
    |> Stream.flat_map(fn poll ->
      options = Enum.at(@poll_sets, rem(poll.id, length(@poll_sets)))

      options
      |> Enum.with_index()
      |> Enum.map(fn {body, position} ->
        %{
          poll_id: poll.id,
          position: position,
          body: body,
          votes_count: 0,
          inserted_at: now,
          updated_at: now
        }
      end)
    end)
    |> insert_chunks(PollOption, chunk_size)
  end

  defp insert_poll_votes!(polls, options_by_poll_id, users, now, max_votes, chunk_size) do
    if max_votes > 0 do
      user_count = length(users)

      polls
      |> Stream.flat_map(fn poll ->
        options = Map.fetch!(options_by_poll_id, poll.id)
        vote_count = 1 + rem(poll.id, max_votes)

        1..vote_count
        |> Enum.map(fn offset ->
          user = Enum.at(users, rem(poll.id + offset, user_count))
          option = Enum.at(options, rem(offset, length(options)))

          %{
            poll_id: poll.id,
            option_id: option.id,
            user_id: user.id,
            inserted_at: now,
            updated_at: now
          }
        end)
      end)
      |> insert_chunks(PollVote, chunk_size, on_conflict: :nothing)
    end
  end

  defp refresh_hashtag_counts!(hashtags) do
    hashtag_ids = Enum.map(hashtags, & &1.id)

    Repo.update_all(from(h in Hashtag, where: h.id in ^hashtag_ids), set: [posts_count: 0])

    Repo.query!(
      """
      UPDATE hashtags h
      SET posts_count = counts.count
      FROM (
        SELECT hashtag_id, COUNT(*)::integer AS count
        FROM post_hashtags
        WHERE hashtag_id = ANY($1::bigint[])
        GROUP BY hashtag_id
      ) counts
      WHERE h.id = counts.hashtag_id
      """,
      [hashtag_ids]
    )
  end

  defp refresh_poll_counts!(polls) do
    poll_ids = Enum.map(polls, & &1.id)

    Repo.update_all(from(o in PollOption, where: o.poll_id in ^poll_ids), set: [votes_count: 0])
    Repo.update_all(from(p in Poll, where: p.id in ^poll_ids), set: [total_votes: 0])

    Repo.query!(
      """
      UPDATE poll_options o
      SET votes_count = counts.count
      FROM (
        SELECT option_id, COUNT(*)::integer AS count
        FROM poll_votes
        WHERE poll_id = ANY($1::bigint[])
        GROUP BY option_id
      ) counts
      WHERE o.id = counts.option_id
      """,
      [poll_ids]
    )

    Repo.query!(
      """
      UPDATE polls p
      SET total_votes = counts.count
      FROM (
        SELECT poll_id, COUNT(*)::integer AS count
        FROM poll_votes
        WHERE poll_id = ANY($1::bigint[])
        GROUP BY poll_id
      ) counts
      WHERE p.id = counts.poll_id
      """,
      [poll_ids]
    )
  end

  defp refresh_comment_counts!(posts) do
    post_ids = Enum.map(posts, & &1.id)

    Repo.update_all(from(p in Post, where: p.id in ^post_ids), set: [comments_count: 0])

    Repo.query!(
      """
      UPDATE posts p
      SET comments_count = counts.count
      FROM (
        SELECT post_id, COUNT(*)::integer AS count
        FROM comments
        WHERE post_id = ANY($1::bigint[])
        GROUP BY post_id
      ) counts
      WHERE p.id = counts.post_id
      """,
      [post_ids]
    )
  end

  defp refresh_like_counts!(posts) do
    post_ids = Enum.map(posts, & &1.id)

    Repo.update_all(from(p in Post, where: p.id in ^post_ids), set: [likes_count: 0])

    Repo.query!(
      """
      UPDATE posts p
      SET likes_count = counts.count
      FROM (
        SELECT likable_id, COUNT(*)::integer AS count
        FROM likes
        WHERE likable_type = 'post' AND likable_id = ANY($1::bigint[])
        GROUP BY likable_id
      ) counts
      WHERE p.id = counts.likable_id
      """,
      [post_ids]
    )
  end

  defp refresh_follow_counts!(users) do
    user_ids = Enum.map(users, & &1.id)

    Repo.update_all(
      from(u in User, where: u.id in ^user_ids),
      set: [followers_count: 0, following_count: 0]
    )

    Repo.query!(
      """
      UPDATE users u
      SET followers_count = counts.count
      FROM (
        SELECT followed_id, COUNT(*)::integer AS count
        FROM follows
        WHERE followed_id = ANY($1::bigint[])
        GROUP BY followed_id
      ) counts
      WHERE u.id = counts.followed_id
      """,
      [user_ids]
    )

    Repo.query!(
      """
      UPDATE users u
      SET following_count = counts.count
      FROM (
        SELECT follower_id, COUNT(*)::integer AS count
        FROM follows
        WHERE follower_id = ANY($1::bigint[])
        GROUP BY follower_id
      ) counts
      WHERE u.id = counts.follower_id
      """,
      [user_ids]
    )
  end

  defp insert_chunks(stream, schema_or_source, chunk_size, opts \\ []) do
    on_conflict = Keyword.get(opts, :on_conflict, :raise)

    stream
    |> Stream.chunk_every(chunk_size)
    |> Enum.each(fn rows ->
      Repo.insert_all(schema_or_source, rows, on_conflict: on_conflict)
    end)
  end

  defp post_body(prefix, index, username) do
    topic = Enum.at(@topics, rem(index, length(@topics)))
    adjective = Enum.at(@adjectives, rem(index * 3, length(@adjectives)))
    opener = Enum.at(@openers, rem(index * 5, length(@openers)))
    hashtag = "##{prefix}_#{topic}"

    case rem(index, 8) do
      0 ->
        "#{opener}. #{hashtag} @#{username} https://example.test/posts/#{index}"

      1 ->
        "#{opener}: #{adjective} #{topic}. Noi dung ngan de feed render that nhanh. #{hashtag}"

      2 ->
        "#{opener}. Dong 1 ve #{topic}.\nDong 2 co xuong dong de test layout.\nDong 3 co #{hashtag}."

      3 ->
        "Hoi nhanh #{index}: ban chon phuong an nao cho #{topic}? #{hashtag}"

      4 ->
        "#{String.duplicate("Day la bai viet dai de test wrapping va do cao card. ", 12)} #{hashtag}"

      5 ->
        "Benchmark post #{index}: likes/comments/poll/preload can on dinh khi du lieu lon. #{hashtag}"

      6 ->
        "Tieng Viet khong dau cho seed local: #{topic} #{adjective}, co mention @#{username} va #{hashtag}."

      _ ->
        "Mix content #{index}: normal text, #{"##{prefix}_performance"}, #{hashtag}, link va mention."
    end
  end

  defp username(prefix, index),
    do: "#{prefix}_user_#{String.pad_leading(to_string(index), 6, "0")}"
end

SeedData.reset_generated!(prefix)

users = SeedData.insert_users!(prefix, user_count, now, chunk_size)
IO.puts("Inserted users: #{length(users)}")

hashtags = SeedData.insert_hashtags!(prefix, now, chunk_size)
IO.puts("Inserted hashtags: #{length(hashtags)}")

posts = SeedData.insert_posts!(users, post_count, prefix, now, draft_ratio, chunk_size)
IO.puts("Inserted posts: #{length(posts)}")

SeedData.insert_post_hashtags!(posts, hashtags, chunk_size)
IO.puts("Inserted post hashtags")

polls = SeedData.insert_polls!(posts, now, poll_ratio, max_poll_votes, users, chunk_size)
IO.puts("Inserted polls: #{length(polls)}")

SeedData.insert_comments!(posts, users, comments_per_post, now, chunk_size)
IO.puts("Inserted comments")

SeedData.insert_likes!(posts, users, likes_per_post, now, chunk_size)
IO.puts("Inserted likes")

SeedData.insert_follows!(users, follows_per_user, now, chunk_size)
IO.puts("Inserted follows")

IO.puts("""

Done.

Login with any generated user:
  username: #{prefix}_user_000001
  password: password123
""")
