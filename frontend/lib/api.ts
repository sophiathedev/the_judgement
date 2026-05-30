import {
  getStoredTokens,
  setStoredTokens,
  clearStoredTokens,
  clearStoredUser,
  isTokenExpired,
} from './auth'

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'

export function avatarSrc(path: string | null | undefined): string | null {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  return `${API_BASE}${path}`
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RegisterPayload {
  username: string
  email: string
  password: string
}

export interface LoginPayload {
  login: string
  password: string
}

export interface AuthResponse {
  id: number
  username: string
  email: string
  date_joined: string
  avatar_url: string | null
  role: 'user' | 'admin' | 'superuser'
  access: string
  refresh: string
}

export interface TokenRefreshResponse {
  access: string
}

export interface ApiUserProfile {
  id: number
  username: string
  date_joined: string
  posts_count: number
  followers_count: number
  following_count: number
  followed_by_me: boolean
  is_self: boolean
  avatar_url: string | null
  cover_url: string | null
  private: boolean
}

export interface FollowResponse {
  following: boolean
  followers_count: number
}

export interface ApiFollowSuggestion {
  id: number
  username: string
  avatar_url: string | null
  followers_count: number
  following_count: number
  followed_by_me: boolean
  reason: string
}

// ─── Auth endpoints ───────────────────────────────────────────────────────────

export async function registerUser(data: RegisterPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function loginUser(data: LoginPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function refreshAccessToken(refresh: string): Promise<TokenRefreshResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/token/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

// ─── Post types & endpoints ───────────────────────────────────────────────────

export interface ApiPostUser {
  id: number
  username: string
  avatar_url?: string | null
}

export interface ApiHashtag {
  name: string
  posts_count?: number
}

export interface ApiPollOption {
  id: number
  position: number
  body: string
  votes_count: number | null
  percentage: number | null
}

export interface ApiPoll {
  id: number
  closes_at: string
  total_votes: number
  closed: boolean
  my_vote_option_id: number | null
  can_vote: boolean
  options: ApiPollOption[]
}

export interface PollDraft {
  options: string[]
  duration_seconds: number
}

export interface ApiMedia {
  id: number
  kind: 'image' | 'video'
  url: string
  content_type: string
}

export interface ApiPost {
  id: number
  body: string
  is_draft: boolean
  published_at: string | null
  user: ApiPostUser
  inserted_at: string
  hashtags: ApiHashtag[]
  media?: ApiMedia[]
  likes_count?: number
  liked_by_me?: boolean
  bookmarks_count?: number
  bookmarked_by_me?: boolean
  reposts_count?: number
  reposted_by_me?: boolean
  comments_count?: number
  poll?: ApiPoll | null
  repost_of?: ApiPost | null
}

export interface RepostResponse {
  reposted: boolean
  reposts_count: number
}

export interface BookmarkResponse {
  bookmarked: boolean
  bookmarks_count: number
}

export interface ApiComment {
  id: number
  body: string
  parent_id: number | null
  user: ApiPostUser
  inserted_at: string
  likes_count: number
  liked_by_me: boolean
  replies?: ApiComment[]
}

export interface LikeResponse {
  liked: boolean
  likes_count: number
}

export interface ListPostsResponse {
  posts: ApiPost[]
  next_cursor: number | null
}

export async function listPosts(opts: { before?: number; limit?: number } = {}): Promise<ListPostsResponse> {
  const params = new URLSearchParams()
  if (opts.before != null) params.set('before', String(opts.before))
  if (opts.limit != null) params.set('limit', String(opts.limit))

  const qs = params.toString()
  const path = qs ? `/api/v1/posts?${qs}` : '/api/v1/posts'

  const res = await authFetch(path, { method: 'GET', cache: 'no-store' })
  const json = await res.json()
  if (!res.ok) throw json
  return { posts: json.posts ?? [], next_cursor: json.next_cursor ?? null }
}

export async function getPost(id: number | string): Promise<ApiPost> {
  const res = await authFetch(`/api/v1/posts/${id}`, { method: 'GET', cache: 'no-store' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.post as ApiPost
}

export async function createPost(
  body: string,
  isDraft = false,
  poll?: PollDraft | null,
  mediaIds: number[] = [],
): Promise<ApiPost> {
  const postPayload: Record<string, unknown> = { body, is_draft: isDraft }

  if (poll && !isDraft) {
    postPayload.poll = {
      duration_seconds: poll.duration_seconds,
      options: poll.options.map(o => ({ body: o })),
    }
  }

  if (mediaIds.length > 0) {
    postPayload.media_ids = mediaIds
  }

  const res = await authFetch('/api/v1/posts', {
    method: 'POST',
    body: JSON.stringify({ post: postPayload }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.post
}

export async function uploadPostMedia(file: File): Promise<ApiMedia> {
  const tokens = getStoredTokens()
  let access = tokens.access
  const refresh = tokens.refresh

  if (access && isTokenExpired(access) && refresh) {
    try {
      const { access: newAccess } = await refreshAccessToken(refresh)
      setStoredTokens(newAccess, refresh)
      access = newAccess
    } catch {
      clearStoredTokens()
      clearStoredUser()
      throw new Error('SESSION_EXPIRED')
    }
  }

  const res = await fetch(`${API_BASE}/api/v1/posts/media`, {
    method: 'POST',
    body: file,
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Filename': file.name,
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
    },
  })
  const json = await res.json()
  if (!res.ok) throw json
  return (json as { media: ApiMedia }).media
}

export async function votePoll(pollId: number, optionId: number): Promise<ApiPoll> {
  const res = await authFetch(`/api/v1/polls/${pollId}/vote`, {
    method: 'POST',
    body: JSON.stringify({ option_id: optionId }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.poll
}

export async function listDrafts(): Promise<ApiPost[]> {
  const res = await authFetch('/api/v1/posts/drafts')
  const json = await res.json()
  if (!res.ok) throw json
  return json.posts ?? []
}

export async function publishDraft(id: number): Promise<ApiPost> {
  const res = await authFetch(`/api/v1/posts/${id}/publish`, { method: 'PATCH' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.post
}

export async function updateDraft(id: number, body: string): Promise<ApiPost> {
  const res = await authFetch(`/api/v1/posts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ post: { body } }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.post
}

export async function deletePost(id: number): Promise<void> {
  const res = await authFetch(`/api/v1/posts/${id}`, { method: 'DELETE' })
  if (!res.ok) {
    const json = await res.json()
    throw json
  }
}

export async function listTrendingHashtags(): Promise<ApiHashtag[]> {
  const res = await fetch(`${API_BASE}/api/v1/hashtags/trending`)
  const json = await res.json()
  if (!res.ok) throw json
  return json.hashtags ?? []
}

export async function searchHashtags(prefix: string): Promise<ApiHashtag[]> {
  if (!prefix) return []
  const res = await fetch(`${API_BASE}/api/v1/hashtags?q=${encodeURIComponent(prefix)}`)
  const json = await res.json()
  if (!res.ok) throw json
  return json.hashtags ?? []
}

export async function listPostsByHashtag(name: string): Promise<ApiPost[]> {
  const res = await authFetch(`/api/v1/hashtags/${encodeURIComponent(name)}/posts`, { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.posts ?? []
}

export async function getUserProfile(username: string): Promise<ApiUserProfile> {
  const res = await authFetch(`/api/v1/users/${encodeURIComponent(username)}`, { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.user
}

export async function listPostsByUser(username: string): Promise<ApiPost[]> {
  const res = await authFetch(`/api/v1/users/${encodeURIComponent(username)}/posts`, { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.posts ?? []
}

export async function listFollowSuggestions(limit = 3): Promise<ApiFollowSuggestion[]> {
  const res = await authFetch(`/api/v1/users/suggestions?limit=${encodeURIComponent(String(limit))}`, {
    method: 'GET',
    cache: 'no-store',
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.users ?? []
}

export async function followUser(username: string): Promise<FollowResponse> {
  const res = await authFetch(`/api/v1/users/${encodeURIComponent(username)}/follow`, {
    method: 'POST',
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

async function uploadImage<TResp>(path: string, field: string, file: File): Promise<TResp> {
  const tokens = getStoredTokens()
  let access = tokens.access
  const refresh = tokens.refresh

  if (access && isTokenExpired(access) && refresh) {
    try {
      const { access: newAccess } = await refreshAccessToken(refresh)
      setStoredTokens(newAccess, refresh)
      access = newAccess
    } catch {
      clearStoredTokens()
      clearStoredUser()
      throw new Error('SESSION_EXPIRED')
    }
  }

  const form = new FormData()
  form.append(field, file)

  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    body: form,
    headers: access ? { Authorization: `Bearer ${access}` } : undefined,
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json as TResp
}

export async function uploadCover(file: File): Promise<{ cover_url: string }> {
  return uploadImage('/api/v1/users/me/cover', 'cover', file)
}

export async function uploadAvatar(file: File): Promise<{ avatar_url: string }> {
  return uploadImage('/api/v1/users/me/avatar', 'avatar', file)
}

// ─── Settings (self) ──────────────────────────────────────────────────────────

export interface ApiSelf {
  id: number
  username: string
  email: string
  date_joined: string
  avatar_url: string | null
  cover_url: string | null
  followers_count: number
  following_count: number
  private: boolean
  role: 'user' | 'admin' | 'superuser'
}

export async function getMe(): Promise<ApiSelf> {
  const res = await authFetch('/api/v1/users/me', { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.user
}

export async function updateEmail(email: string): Promise<ApiSelf> {
  const res = await authFetch('/api/v1/users/me/email', {
    method: 'PATCH',
    body: JSON.stringify({ email }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.user
}

export async function updatePassword(
  current_password: string,
  password: string,
  password_confirmation: string,
): Promise<void> {
  const res = await authFetch('/api/v1/users/me/password', {
    method: 'PATCH',
    body: JSON.stringify({ current_password, password, password_confirmation }),
  })
  if (!res.ok) {
    const json = await res.json()
    throw json
  }
}

export async function updatePrivacy(isPrivate: boolean): Promise<ApiSelf> {
  const res = await authFetch('/api/v1/users/me/privacy', {
    method: 'PATCH',
    body: JSON.stringify({ private: isPrivate }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.user
}

export interface ApiFollowListItem {
  id: number
  username: string
  avatar_url: string | null
  followers_count: number
  followed_by_me: boolean
  is_self: boolean
}

export async function listFollowers(username: string): Promise<ApiFollowListItem[]> {
  const res = await authFetch(`/api/v1/users/${encodeURIComponent(username)}/followers`, { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.users ?? []
}

export async function listFollowing(username: string): Promise<ApiFollowListItem[]> {
  const res = await authFetch(`/api/v1/users/${encodeURIComponent(username)}/following`, { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.users ?? []
}

// ─── Search ───────────────────────────────────────────────────────────────────

export interface ApiSearchUser {
  id: number
  username: string
  avatar_url: string | null
  followers_count: number
  following_count: number
  followed_by_me: boolean
}

export interface ApiSearchTop {
  posts: ApiPost[]
  users: ApiSearchUser[]
  hashtags: ApiHashtag[]
}

export async function searchTop(q: string): Promise<ApiSearchTop> {
  const res = await authFetch(`/api/v1/search?q=${encodeURIComponent(q)}`, {
    method: 'GET',
    cache: 'no-store',
  })
  const json = await res.json()
  if (!res.ok) throw json
  return {
    posts: json.posts ?? [],
    users: json.users ?? [],
    hashtags: json.hashtags ?? [],
  }
}

export async function searchPosts(q: string, limit = 30): Promise<ApiPost[]> {
  const res = await authFetch(
    `/api/v1/search/posts?q=${encodeURIComponent(q)}&limit=${limit}`,
    { method: 'GET', cache: 'no-store' },
  )
  const json = await res.json()
  if (!res.ok) throw json
  return json.posts ?? []
}

export async function searchUsers(q: string, limit = 30): Promise<ApiSearchUser[]> {
  const res = await authFetch(
    `/api/v1/search/users?q=${encodeURIComponent(q)}&limit=${limit}`,
    { method: 'GET', cache: 'no-store' },
  )
  const json = await res.json()
  if (!res.ok) throw json
  return json.users ?? []
}

export async function searchHashtagsAll(q: string, limit = 30): Promise<ApiHashtag[]> {
  if (!q.trim()) return []
  const res = await fetch(
    `${API_BASE}/api/v1/hashtags?q=${encodeURIComponent(q)}&limit=${limit}`,
  )
  const json = await res.json()
  if (!res.ok) throw json
  return json.hashtags ?? []
}

export async function unfollowUser(username: string): Promise<FollowResponse> {
  const res = await authFetch(`/api/v1/users/${encodeURIComponent(username)}/follow`, {
    method: 'DELETE',
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

// ─── Like endpoints ───────────────────────────────────────────────────────────

export async function likePost(id: number): Promise<LikeResponse> {
  const res = await authFetch(`/api/v1/posts/${id}/like`, { method: 'POST' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function unlikePost(id: number): Promise<LikeResponse> {
  const res = await authFetch(`/api/v1/posts/${id}/like`, { method: 'DELETE' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

// ─── Bookmark endpoints ───────────────────────────────────────────────────────

export async function bookmarkPost(id: number): Promise<BookmarkResponse> {
  const res = await authFetch(`/api/v1/posts/${id}/bookmark`, { method: 'POST' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function unbookmarkPost(id: number): Promise<BookmarkResponse> {
  const res = await authFetch(`/api/v1/posts/${id}/bookmark`, { method: 'DELETE' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

// ─── Repost endpoints ─────────────────────────────────────────────────────────

export async function repostPost(id: number, body = ''): Promise<RepostResponse> {
  const res = await authFetch(`/api/v1/posts/${id}/repost`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function unrepostPost(id: number): Promise<RepostResponse> {
  const res = await authFetch(`/api/v1/posts/${id}/repost`, { method: 'DELETE' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function listBookmarkedPosts(
  opts: { before?: number; limit?: number } = {},
): Promise<ListPostsResponse> {
  const params = new URLSearchParams()
  if (opts.before != null) params.set('before', String(opts.before))
  if (opts.limit != null) params.set('limit', String(opts.limit))

  const qs = params.toString()
  const path = qs ? `/api/v1/posts/bookmarks?${qs}` : '/api/v1/posts/bookmarks'

  const res = await authFetch(path, { method: 'GET', cache: 'no-store' })
  const json = await res.json()
  if (!res.ok) throw json
  return { posts: json.posts ?? [], next_cursor: json.next_cursor ?? null }
}

// ─── Comment endpoints ────────────────────────────────────────────────────────

export async function listComments(postId: number): Promise<ApiComment[]> {
  const res = await authFetch(`/api/v1/posts/${postId}/comments`, { method: 'GET' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.comments ?? []
}

export async function createComment(
  postId: number,
  body: string,
  parentId?: number | null,
): Promise<ApiComment> {
  const res = await authFetch(`/api/v1/posts/${postId}/comments`, {
    method: 'POST',
    body: JSON.stringify({
      comment: { body, parent_id: parentId ?? null },
    }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.comment
}

export async function deleteComment(id: number): Promise<void> {
  const res = await authFetch(`/api/v1/comments/${id}`, { method: 'DELETE' })
  if (!res.ok) {
    const json = await res.json()
    throw json
  }
}

export async function likeComment(id: number): Promise<LikeResponse> {
  const res = await authFetch(`/api/v1/comments/${id}/like`, { method: 'POST' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

export async function unlikeComment(id: number): Promise<LikeResponse> {
  const res = await authFetch(`/api/v1/comments/${id}/like`, { method: 'DELETE' })
  const json = await res.json()
  if (!res.ok) throw json
  return json
}

// ─── Notifications ────────────────────────────────────────────────────────────

export type NotificationType =
  | 'like_post'
  | 'comment_post'
  | 'like_comment'
  | 'reply_comment'
  | 'follow'
  | 'repost_post'

export interface ApiNotificationActor {
  id: number
  username: string
  avatar_url: string | null
}

export interface ApiNotificationTarget {
  id: number
  body_preview?: string
  post_id?: number
  username?: string
}

export interface ApiNotification {
  id: number
  type: NotificationType
  target_type: 'post' | 'comment' | 'user'
  target_id: number
  target: ApiNotificationTarget | null
  actors: ApiNotificationActor[]
  actors_count: number
  is_read: boolean
  last_event_at: string
  inserted_at: string
}

export async function listNotifications(before?: string): Promise<ApiNotification[]> {
  const q = before ? `?before=${encodeURIComponent(before)}` : ''
  const res = await authFetch(`/api/v1/notifications${q}`)
  const json = await res.json()
  if (!res.ok) throw json
  return json.notifications as ApiNotification[]
}

export async function getUnreadCount(): Promise<number> {
  const res = await authFetch('/api/v1/notifications/unread/count')
  const json = await res.json()
  if (!res.ok) throw json
  return json.count as number
}

export async function markNotificationRead(id: number): Promise<void> {
  const res = await authFetch(`/api/v1/notifications/${id}/read`, { method: 'PATCH' })
  if (!res.ok && res.status !== 204) {
    const json = await res.json().catch(() => ({}))
    throw json
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  const res = await authFetch('/api/v1/notifications/read-all', { method: 'PATCH' })
  if (!res.ok && res.status !== 204) {
    const json = await res.json().catch(() => ({}))
    throw json
  }
}

// ─── Messages ────────────────────────────────────────────────────────────────

export interface ApiOtherUser {
  id: number
  username: string
  avatar_url: string | null
}

export interface ApiConversation {
  id: number
  other_user: ApiOtherUser | null
  last_message_at: string | null
  last_message_preview: string | null
  unread_count: number
}

export interface ApiMessageMedia {
  id: number
  kind: 'image' | 'video'
  url: string
  content_type: string
  byte_size?: number
}

export interface ApiMessage {
  id: number
  conversation_id: number
  sender_id: number
  body: string
  inserted_at: string
  media: ApiMessageMedia[]
}

export async function listConversations(before?: string): Promise<ApiConversation[]> {
  const qs = before ? `?before=${encodeURIComponent(before)}` : ''
  const res = await authFetch(`/api/v1/conversations${qs}`, { cache: 'no-store' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.conversations ?? []
}

export async function startConversation(username: string): Promise<ApiConversation> {
  const res = await authFetch('/api/v1/conversations', {
    method: 'POST',
    body: JSON.stringify({ username }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.conversation
}

export async function getConversation(id: number): Promise<ApiConversation> {
  const res = await authFetch(`/api/v1/conversations/${id}`, { cache: 'no-store' })
  const json = await res.json()
  if (!res.ok) throw json
  return json.conversation
}

export async function listMessages(
  conversationId: number,
  before?: number,
): Promise<ApiMessage[]> {
  const qs = before != null ? `?before=${before}` : ''
  const res = await authFetch(
    `/api/v1/conversations/${conversationId}/messages${qs}`,
    { cache: 'no-store' },
  )
  const json = await res.json()
  if (!res.ok) throw json
  return json.messages ?? []
}

export async function sendMessage(
  conversationId: number,
  body: string,
  mediaIds: number[] = [],
): Promise<ApiMessage> {
  const res = await authFetch(`/api/v1/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message: { body, media_ids: mediaIds } }),
  })
  const json = await res.json()
  if (!res.ok) throw json
  return json.message
}

export async function uploadMessageMedia(file: File): Promise<ApiMessageMedia> {
  const tokens = getStoredTokens()
  let access = tokens.access
  const refresh = tokens.refresh

  if (access && isTokenExpired(access) && refresh) {
    try {
      const { access: newAccess } = await refreshAccessToken(refresh)
      setStoredTokens(newAccess, refresh)
      access = newAccess
    } catch {
      clearStoredTokens()
      clearStoredUser()
      throw new Error('SESSION_EXPIRED')
    }
  }

  const res = await fetch(`${API_BASE}/api/v1/messages/media`, {
    method: 'POST',
    body: file,
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Filename': file.name,
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
    },
  })
  const json = await res.json()
  if (!res.ok) throw json
  return (json as { media: ApiMessageMedia }).media
}

export async function markConversationRead(id: number): Promise<void> {
  const res = await authFetch(`/api/v1/conversations/${id}/read`, { method: 'PATCH' })
  if (!res.ok && res.status !== 204) {
    const json = await res.json().catch(() => ({}))
    throw json
  }
}

export async function getMessagesUnreadCount(): Promise<number> {
  const res = await authFetch('/api/v1/conversations/unread/count')
  const json = await res.json()
  if (!res.ok) throw json
  return json.count as number
}

// ─── Authenticated fetch ──────────────────────────────────────────────────────
// Tự động refresh access token khi hết hạn trước khi gửi request.
// Ném lỗi SESSION_EXPIRED nếu cả refresh token cũng không còn hợp lệ.

export async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const tokens = getStoredTokens()
  let access = tokens.access
  const refresh = tokens.refresh

  if (access && isTokenExpired(access) && refresh) {
    try {
      const { access: newAccess } = await refreshAccessToken(refresh)
      setStoredTokens(newAccess, refresh)
      access = newAccess
    } catch {
      clearStoredTokens()
      clearStoredUser()
      throw new Error('SESSION_EXPIRED')
    }
  }

  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
    },
  })
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export interface AdminDashboardStats {
  users: { total: number; banned: number; admin: number; new_today: number }
  posts: { total: number; deleted: number; new_today: number }
  comments: { total: number; deleted: number; new_today: number }
}

export interface AdminUser {
  id: number
  username: string
  email: string
  role: 'user' | 'admin' | 'superuser'
  avatar_url: string | null
  cover_url?: string | null
  private: boolean
  banned_at: string | null
  banned_reason?: string | null
  followers_count: number
  following_count: number
  inserted_at: string
  updated_at?: string
}

export interface AdminPost {
  id: number
  body: string | null
  is_draft: boolean
  published_at: string | null
  deleted_at: string | null
  deleted_reason: string | null
  deleted_by_id: number | null
  user_id: number
  repost_of_id: number | null
  likes_count: number
  comments_count: number
  reposts_count: number
  inserted_at: string
  user: { id: number; username: string; avatar_url: string | null } | null
}

export interface AdminComment {
  id: number
  body: string
  post_id: number
  parent_id: number | null
  user_id: number
  deleted_at: string | null
  deleted_reason: string | null
  deleted_by_id: number | null
  likes_count: number
  inserted_at: string
  user: { id: number; username: string; avatar_url: string | null } | null
}

interface ListParams {
  limit?: number
  before_id?: number
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== '',
  )
  if (entries.length === 0) return ''
  const usp = new URLSearchParams()
  for (const [k, v] of entries) usp.set(k, String(v))
  return `?${usp.toString()}`
}

async function adminJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await authFetch(path, options)
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw json
  return json as T
}

export async function getAdminStats(): Promise<AdminDashboardStats> {
  const data = await adminJson<{ data: AdminDashboardStats }>('/api/v1/admin/dashboard/stats')
  return data.data
}

export interface AdminUserListParams extends ListParams {
  role?: 'user' | 'admin' | 'superuser'
  status?: 'active' | 'banned'
  q?: string
}

export async function listAdminUsers(params: AdminUserListParams = {}): Promise<AdminUser[]> {
  const qs = buildQuery({ ...params })
  const data = await adminJson<{ data: AdminUser[] }>(`/api/v1/admin/users${qs}`)
  return data.data
}

export async function getAdminUser(id: number): Promise<AdminUser> {
  const data = await adminJson<{ data: AdminUser }>(`/api/v1/admin/users/${id}`)
  return data.data
}

export async function banUser(id: number, reason?: string): Promise<AdminUser> {
  const data = await adminJson<{ data: AdminUser }>(`/api/v1/admin/users/${id}/ban`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason ?? null }),
  })
  return data.data
}

export async function unbanUser(id: number): Promise<AdminUser> {
  const data = await adminJson<{ data: AdminUser }>(`/api/v1/admin/users/${id}/unban`, {
    method: 'POST',
  })
  return data.data
}

export async function updateUserRole(
  id: number,
  role: 'user' | 'admin' | 'superuser',
): Promise<AdminUser> {
  const data = await adminJson<{ data: AdminUser }>(`/api/v1/admin/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  })
  return data.data
}

export interface AdminPostListParams extends ListParams {
  status?: 'all' | 'active' | 'deleted'
  user_id?: number
  q?: string
}

export async function listAdminPosts(params: AdminPostListParams = {}): Promise<AdminPost[]> {
  const qs = buildQuery({ ...params })
  const data = await adminJson<{ data: AdminPost[] }>(`/api/v1/admin/posts${qs}`)
  return data.data
}

export async function deleteAdminPost(id: number, reason?: string): Promise<AdminPost> {
  const data = await adminJson<{ data: AdminPost }>(`/api/v1/admin/posts/${id}`, {
    method: 'DELETE',
    body: JSON.stringify({ reason: reason ?? null }),
  })
  return data.data
}

export async function restoreAdminPost(id: number): Promise<AdminPost> {
  const data = await adminJson<{ data: AdminPost }>(`/api/v1/admin/posts/${id}/restore`, {
    method: 'POST',
  })
  return data.data
}

export interface AdminCommentListParams extends ListParams {
  status?: 'all' | 'active' | 'deleted'
  post_id?: number
}

export async function listAdminComments(
  params: AdminCommentListParams = {},
): Promise<AdminComment[]> {
  const qs = buildQuery({ ...params })
  const data = await adminJson<{ data: AdminComment[] }>(`/api/v1/admin/comments${qs}`)
  return data.data
}

export async function deleteAdminComment(id: number, reason?: string): Promise<AdminComment> {
  const data = await adminJson<{ data: AdminComment }>(`/api/v1/admin/comments/${id}`, {
    method: 'DELETE',
    body: JSON.stringify({ reason: reason ?? null }),
  })
  return data.data
}

export async function restoreAdminComment(id: number): Promise<AdminComment> {
  const data = await adminJson<{ data: AdminComment }>(
    `/api/v1/admin/comments/${id}/restore`,
    { method: 'POST' },
  )
  return data.data
}
