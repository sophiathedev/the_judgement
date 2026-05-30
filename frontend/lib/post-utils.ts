import type { ApiPost, ApiComment, ApiPoll, ApiMedia } from './api'
import type { Post } from '@/components/feed/PostCard'

const AVATAR_COLORS = [
  'from-blue-500 to-cyan-400',
  'from-purple-500 to-pink-500',
  'from-emerald-500 to-teal-400',
  'from-orange-400 to-rose-500',
  'from-sky-400 to-indigo-500',
  'from-twitter-500 to-twitter-600',
]

export function avatarColor(username: string): string {
  let hash = 0
  for (let i = 0; i < username.length; i++) hash = username.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const s = Math.floor(diff / 1000)
  if (s < 60)  return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60)  return `${m} phút`
  const h = Math.floor(m / 60)
  if (h < 24)  return `${h} giờ`
  const d = Math.floor(h / 24)
  if (d < 30)  return `${d} ngày`
  const mo = Math.floor(d / 30)
  if (mo < 12) return `${mo} tháng`
  return `${Math.floor(mo / 12)} năm`
}

export function toPostCard(p: ApiPost): Post {
  return {
    id: p.id,
    userId: p.user.id,
    name: p.user.username,
    username: p.user.username,
    initials: p.user.username[0].toUpperCase(),
    avatarColor: avatarColor(p.user.username),
    avatarUrl: p.user.avatar_url ?? null,
    time: relativeTime(p.published_at ?? p.inserted_at),
    content: p.body,
    replies: p.comments_count ?? 0,
    reposts: p.reposts_count ?? 0,
    repostedByMe: p.reposted_by_me ?? false,
    repostOf: p.repost_of ? toPostCard(p.repost_of) : null,
    likes: p.likes_count ?? 0,
    likedByMe: p.liked_by_me ?? false,
    commentsCount: p.comments_count ?? 0,
    views: 0,
    hashtags: (p.hashtags ?? []).map(h => h.name),
    poll: p.poll ? toPollCard(p.poll) : undefined,
    media: p.media ?? [],
    bookmarks: p.bookmarks_count ?? 0,
    bookmarkedByMe: p.bookmarked_by_me ?? false,
  }
}

export type { ApiMedia }

// ─── Poll types ───────────────────────────────────────────────────────────────

export interface PollOptionCard {
  id: number
  position: number
  body: string
  votesCount: number | null
  percentage: number | null
}

export interface PollCard {
  id: number
  closesAt: string
  totalVotes: number
  closed: boolean
  myVoteOptionId: number | null
  canVote: boolean
  options: PollOptionCard[]
}

export function toPollCard(p: ApiPoll): PollCard {
  return {
    id: p.id,
    closesAt: p.closes_at,
    totalVotes: p.total_votes,
    closed: p.closed,
    myVoteOptionId: p.my_vote_option_id,
    canVote: p.can_vote,
    options: p.options.map(o => ({
      id: o.id,
      position: o.position,
      body: o.body,
      votesCount: o.votes_count,
      percentage: o.percentage,
    })),
  }
}

// ─── Comment types ────────────────────────────────────────────────────────────

export interface CommentCard {
  id: number
  parentId: number | null
  userId: number
  name: string
  username: string
  initials: string
  avatarColor: string
  avatarUrl?: string | null
  time: string
  content: string
  likes: number
  likedByMe: boolean
  replies: CommentCard[]
}

export function toCommentCard(c: ApiComment): CommentCard {
  return {
    id: c.id,
    parentId: c.parent_id,
    userId: c.user.id,
    name: c.user.username,
    username: c.user.username,
    initials: c.user.username[0].toUpperCase(),
    avatarColor: avatarColor(c.user.username),
    avatarUrl: c.user.avatar_url ?? null,
    time: relativeTime(c.inserted_at),
    content: c.body,
    likes: c.likes_count,
    likedByMe: c.liked_by_me,
    replies: (c.replies ?? []).map(toCommentCard),
  }
}
