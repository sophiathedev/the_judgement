defmodule TheJudgementWeb.Router do
  use TheJudgementWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
  end

  pipeline :authenticated do
    plug TheJudgement.Auth.Pipeline
  end

  pipeline :maybe_authenticated do
    plug TheJudgement.Auth.MaybeAuthenticate
  end

  pipeline :admin_required do
    plug TheJudgement.Auth.RequireRole, [:admin, :superuser]
  end

  pipeline :superuser_required do
    plug TheJudgement.Auth.RequireRole, [:superuser]
  end

  scope "/api/v1", TheJudgementWeb do
    pipe_through [:api, :maybe_authenticated]

    post "/auth/register", AuthController, :register
    post "/auth/login", AuthController, :login
    post "/auth/token/refresh", AuthController, :token_refresh

    get "/posts", PostsController, :index
    get "/users/suggestions", UsersController, :suggestions
    get "/users/me", UsersController, :me
    get "/users/:username/posts", UsersController, :posts
    get "/users/:username/followers", UsersController, :followers
    get "/users/:username/following", UsersController, :following
    get "/users/:username", UsersController, :show

    get "/hashtags/trending", HashtagsController, :trending
    get "/hashtags", HashtagsController, :search
    get "/hashtags/:name/posts", HashtagsController, :posts

    get "/search", SearchController, :top
    get "/search/posts", SearchController, :posts
    get "/search/users", SearchController, :users

    get "/posts/:post_id/comments", CommentsController, :index
  end

  scope "/api/v1", TheJudgementWeb do
    pipe_through [:api, :authenticated]

    post "/posts", PostsController, :create
    post "/posts/media", PostsController, :upload_media
    get "/posts/drafts", PostsController, :drafts
    get "/posts/bookmarks", BookmarksController, :index
    post "/posts/:id/bookmark", BookmarksController, :create
    delete "/posts/:id/bookmark", BookmarksController, :delete
    patch "/posts/:id/publish", PostsController, :publish
    patch "/posts/:id", PostsController, :update
    delete "/posts/:id", PostsController, :delete

    post "/posts/:id/like", LikesController, :create
    delete "/posts/:id/like", LikesController, :delete

    post "/posts/:id/repost", RepostsController, :create
    delete "/posts/:id/repost", RepostsController, :delete

    post "/posts/:post_id/comments", CommentsController, :create
    delete "/comments/:id", CommentsController, :delete

    post "/comments/:id/like", LikesController, :comment_create
    delete "/comments/:id/like", LikesController, :comment_delete

    post "/polls/:id/vote", PollsController, :vote

    post "/users/:username/follow", FollowsController, :create
    delete "/users/:username/follow", FollowsController, :delete

    post "/users/me/avatar", UsersController, :update_avatar
    post "/users/me/cover", UsersController, :update_cover

    patch "/users/me/email", UsersController, :update_email
    patch "/users/me/password", UsersController, :update_password
    patch "/users/me/privacy", UsersController, :update_privacy

    get "/notifications", NotificationsController, :index
    get "/notifications/unread/count", NotificationsController, :unread_count
    patch "/notifications/read-all", NotificationsController, :mark_all_read
    patch "/notifications/:id/read", NotificationsController, :mark_read

    get "/conversations", ConversationsController, :index
    post "/conversations", ConversationsController, :create
    get "/conversations/unread/count", ConversationsController, :unread_total
    get "/conversations/:id", ConversationsController, :show
    patch "/conversations/:id/read", ConversationsController, :mark_read

    get "/conversations/:conversation_id/messages", MessagesController, :index
    post "/conversations/:conversation_id/messages", MessagesController, :create

    post "/messages/media", MessagesMediaController, :create
  end

  scope "/api/v1/admin", TheJudgementWeb do
    pipe_through [:api, :authenticated, :admin_required]

    get "/dashboard/stats", AdminDashboardController, :stats

    get "/users", AdminUserController, :index
    get "/users/:id", AdminUserController, :show
    post "/users/:id/ban", AdminUserController, :ban
    post "/users/:id/unban", AdminUserController, :unban

    get "/posts", AdminPostController, :index
    delete "/posts/:id", AdminPostController, :delete
    post "/posts/:id/restore", AdminPostController, :restore

    get "/comments", AdminCommentController, :index
    delete "/comments/:id", AdminCommentController, :delete
    post "/comments/:id/restore", AdminCommentController, :restore
  end

  scope "/api/v1/admin", TheJudgementWeb do
    pipe_through [:api, :authenticated, :superuser_required]

    patch "/users/:id/role", AdminUserController, :update_role
  end

  # Catch-all `:id` đặt CUỐI cùng để không nuốt các path đặc biệt như
  # /posts/drafts, /posts/bookmarks, /posts/media.
  scope "/api/v1", TheJudgementWeb do
    pipe_through [:api, :maybe_authenticated]

    get "/posts/:id", PostsController, :show
  end
end
