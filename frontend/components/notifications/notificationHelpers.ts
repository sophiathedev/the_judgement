import type { ApiNotification, NotificationType } from '@/lib/api'

export function actorsText(n: ApiNotification): string {
  const a = n.actors
  if (a.length === 0) return ''
  if (n.actors_count === 1) return `@${a[0].username}`
  if (n.actors_count === 2 && a[1]) return `@${a[0].username} và @${a[1].username}`
  const remaining = n.actors_count - 2
  return `@${a[0].username}, @${a[1]?.username ?? '...'} và ${remaining} người khác`
}

const VERBS: Record<NotificationType, string> = {
  like_post: 'đã thích bài viết của bạn',
  comment_post: 'đã bình luận bài viết của bạn',
  like_comment: 'đã thích bình luận của bạn',
  reply_comment: 'đã trả lời bình luận của bạn',
  follow: 'đã theo dõi bạn',
  repost_post: 'đã đăng lại bài viết của bạn',
}

export function notificationText(n: ApiNotification): string {
  return `${actorsText(n)} ${VERBS[n.type]}`
}

export function notificationIcon(type: NotificationType): 'heart' | 'comment' | 'user' | 'repeat' {
  if (type === 'like_post' || type === 'like_comment') return 'heart'
  if (type === 'comment_post' || type === 'reply_comment') return 'comment'
  if (type === 'repost_post') return 'repeat'
  return 'user'
}

export function notificationIconColor(type: NotificationType): string {
  if (type === 'like_post' || type === 'like_comment') return 'bg-pink-500'
  if (type === 'comment_post' || type === 'reply_comment') return 'bg-twitter-500'
  if (type === 'repost_post') return 'bg-emerald-500'
  return 'bg-emerald-500'
}

/**
 * Đường dẫn điều hướng khi người dùng click thông báo.
 * Trả null nếu không xác định được (vd target đã bị xoá).
 */
export function notificationHref(n: ApiNotification): string | null {
  const lead = n.actors[0]
  const target = n.target

  switch (n.type) {
    case 'like_post':
    case 'comment_post':
    case 'repost_post':
      return target?.id ? `/posts/${target.id}` : null

    case 'like_comment':
    case 'reply_comment':
      if (!target?.post_id) return null
      return `/posts/${target.post_id}#comment-${target.id}`

    case 'follow':
      return lead ? `/users/${encodeURIComponent(lead.username)}` : null
  }
}
