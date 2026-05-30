defmodule TheJudgementWeb.UsersControllerTest do
  use TheJudgementWeb.ConnCase, async: true

  alias TheJudgement.Accounts
  alias TheJudgement.Auth.Guardian
  alias TheJudgement.Follows
  alias TheJudgement.Posts

  defp user_fixture(attrs) do
    unique = System.unique_integer([:positive])

    attrs =
      Map.merge(
        %{
          "username" => "user#{unique}",
          "email" => "user#{unique}@example.com",
          "password" => "password123"
        },
        attrs
      )

    {:ok, user} = Accounts.register_user(attrs)
    user
  end

  defp auth_conn(conn, user) do
    {:ok, token, _claims} = Guardian.encode_and_sign(user, %{}, token_type: "access")
    put_req_header(conn, "authorization", "Bearer #{token}")
  end

  test "shows a public user profile", %{conn: conn} do
    user = user_fixture(%{"username" => "profile_user"})
    {:ok, _post} = Posts.create_post(user, %{"body" => "public profile post"})

    conn = get(conn, ~p"/api/v1/users/profile_user")

    assert %{
             "user" => %{
               "id" => id,
               "username" => "profile_user",
               "date_joined" => _date_joined,
               "posts_count" => 1
             }
           } = json_response(conn, 200)

    assert id == user.id
  end

  test "returns public posts for a user and excludes drafts", %{conn: conn} do
    user = user_fixture(%{"username" => "posts_user"})
    other = user_fixture(%{"username" => "other_user"})

    {:ok, older} = Posts.create_post(user, %{"body" => "older public post"})
    {:ok, newer} = Posts.create_post(user, %{"body" => "newer public post"})
    {:ok, _draft} = Posts.create_post(user, %{"body" => "private draft", "is_draft" => true})
    {:ok, _other_post} = Posts.create_post(other, %{"body" => "other user post"})

    conn = get(conn, ~p"/api/v1/users/posts_user/posts")

    assert %{"posts" => posts} = json_response(conn, 200)
    assert Enum.map(posts, & &1["id"]) == [newer.id, older.id]
    assert Enum.all?(posts, &(&1["user"]["username"] == "posts_user"))
  end

  test "returns 404 for an unknown user profile", %{conn: conn} do
    conn = get(conn, ~p"/api/v1/users/missing_user")

    assert json_response(conn, 404)
  end

  test "returns 404 for posts from an unknown user", %{conn: conn} do
    conn = get(conn, ~p"/api/v1/users/missing_user/posts")

    assert json_response(conn, 404)
  end

  test "suggests relevant users to follow for the current user", %{conn: conn} do
    current = user_fixture(%{"username" => "current_user"})
    connector = user_fixture(%{"username" => "connector"})
    mutual = user_fixture(%{"username" => "mutual_candidate"})
    shared = user_fixture(%{"username" => "shared_candidate"})
    popular = user_fixture(%{"username" => "popular_candidate"})
    already_followed = user_fixture(%{"username" => "already_followed"})
    popular_follower = user_fixture(%{"username" => "popular_follower"})

    {:ok, _} = Follows.follow(current, connector)
    {:ok, _} = Follows.follow(connector, mutual)
    {:ok, _} = Follows.follow(current, already_followed)
    {:ok, _} = Follows.follow(popular_follower, popular)

    {:ok, _} = Posts.create_post(current, %{"body" => "Learning #elixir"})
    {:ok, _} = Posts.create_post(shared, %{"body" => "Building with #elixir"})

    conn =
      conn
      |> auth_conn(current)
      |> get(~p"/api/v1/users/suggestions")

    usernames =
      conn
      |> json_response(200)
      |> Map.fetch!("users")
      |> Enum.map(& &1["username"])

    assert Enum.take(usernames, 3) == [
             "mutual_candidate",
             "shared_candidate",
             "popular_candidate"
           ]

    refute "current_user" in usernames
    refute "connector" in usernames
    refute "already_followed" in usernames
  end
end
