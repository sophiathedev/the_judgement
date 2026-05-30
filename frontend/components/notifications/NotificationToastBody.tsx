'use client'

import { useRouter } from 'next/navigation'
import { Heart, MessageCircle, User, X, Repeat2 } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import type { ApiNotification } from '@/lib/api'
import {
  notificationText,
  notificationIcon,
  notificationIconColor,
  notificationHref,
} from './notificationHelpers'
import { markNotificationRead } from '@/lib/api'
import { useNotifications } from '@/hooks/useNotifications'

interface Props {
  notification: ApiNotification
  onClose?: () => void
}

const TITLES: Record<ApiNotification['type'], string> = {
  like_post: 'Lượt thích mới',
  comment_post: 'Bình luận mới',
  like_comment: 'Lượt thích mới',
  reply_comment: 'Trả lời mới',
  follow: 'Người theo dõi mới',
  repost_post: 'Đăng lại mới',
}

export function NotificationToastBody({ notification: n, onClose }: Props) {
  const router = useRouter()
  const { setUnreadCount } = useNotifications()
  const lead = n.actors[0]
  const iconBg = notificationIconColor(n.type)
  const icon = notificationIcon(n.type)
  const title = TITLES[n.type]
  const body = notificationText(n)

  function navigate() {
    if (!n.is_read) {
      setUnreadCount(c => Math.max(0, c - 1))
      markNotificationRead(n.id).catch(() => {})
    }
    const href = notificationHref(n)
    router.push(href ?? '/notifications')
    onClose?.()
  }

  function handleClose(e: React.MouseEvent) {
    e.stopPropagation()
    onClose?.()
  }

  return (
    <div
      onClick={navigate}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          navigate()
        }
      }}
      className="group relative flex w-[360px] max-w-[calc(100vw-2rem)] gap-3 overflow-hidden rounded-2xl border border-border bg-surface px-4 py-3 pr-10 shadow-[0_8px_24px_rgba(0,0,0,0.5)] cursor-pointer transition-all hover:border-twitter-500/60 hover:bg-[color-mix(in_srgb,var(--surface)_88%,white_12%)]"
    >
      {/* Accent stripe */}
      <span className={`absolute left-0 top-0 bottom-0 w-1 ${iconBg}`} />

      {/* Avatar + icon overlay */}
      <div className="relative shrink-0">
        {lead ? (
          <Avatar username={lead.username} avatarUrl={lead.avatar_url} size={44} />
        ) : (
          <div className="w-11 h-11 rounded-full bg-border" />
        )}
        <div
          className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white border-2 border-surface ${iconBg}`}
        >
          {icon === 'heart' && <Heart size={14} fill="currentColor" strokeWidth={0} />}
          {icon === 'comment' && <MessageCircle size={14} fill="currentColor" strokeWidth={0} />}
          {icon === 'user' && <User size={14} fill="currentColor" strokeWidth={0} />}
          {icon === 'repeat' && <Repeat2 size={14} strokeWidth={2.5} />}
        </div>
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-text-secondary text-[0.75rem] font-bold uppercase tracking-wide leading-none">
          {title}
        </p>
        <p className="mt-1 text-text-primary text-[0.9375rem] leading-[1.3] line-clamp-3 break-words">
          {body}
        </p>
      </div>

      {/* Close */}
      <button
        type="button"
        onClick={handleClose}
        aria-label="Đóng"
        className="absolute top-2 right-2 p-1 rounded-full text-text-secondary opacity-0 group-hover:opacity-100 hover:bg-border hover:text-text-primary transition-all cursor-pointer"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </div>
  )
}
