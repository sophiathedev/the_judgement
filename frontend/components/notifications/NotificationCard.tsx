'use client'

import { useRouter } from 'next/navigation'
import { Heart, MessageCircle, User, Repeat2 } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import type { ApiNotification } from '@/lib/api'
import { markNotificationRead } from '@/lib/api'
import {
  notificationText,
  notificationIcon,
  notificationIconColor,
  notificationHref,
} from './notificationHelpers'

interface Props {
  notification: ApiNotification
  onRead: (id: number) => void
}

export function NotificationCard({ notification: n, onRead }: Props) {
  const router = useRouter()
  const lead = n.actors[0]
  const icon = notificationIcon(n.type)
  const iconBg = notificationIconColor(n.type)
  const text = notificationText(n)

  function handleClick() {
    if (!n.is_read) {
      onRead(n.id)
      markNotificationRead(n.id).catch(() => {})
    }

    const href = notificationHref(n)
    if (href) router.push(href)
  }

  return (
    <div
      onClick={handleClick}
      className={`relative px-4 py-3 border-b border-border cursor-pointer transition-colors flex gap-3 ${
        n.is_read ? 'hover:bg-surface' : 'bg-twitter-500/[0.06] hover:bg-twitter-500/10'
      }`}
    >
      {!n.is_read && (
        <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-twitter-500" />
      )}

      {/* Avatar + icon overlay */}
      <div className="relative shrink-0">
        {lead ? (
          <Avatar username={lead.username} avatarUrl={lead.avatar_url} size={44} />
        ) : (
          <div className="w-11 h-11 rounded-full bg-border" />
        )}
        <div
          className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white border-2 border-background ${iconBg}`}
        >
          {icon === 'heart' && <Heart size={12} fill="currentColor" strokeWidth={0} />}
          {icon === 'comment' && <MessageCircle size={12} fill="currentColor" strokeWidth={0} />}
          {icon === 'user' && <User size={12} fill="currentColor" strokeWidth={0} />}
          {icon === 'repeat' && <Repeat2 size={12} strokeWidth={2.5} />}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-text-primary text-[0.9375rem] leading-[1.3] break-words">
          {text}
        </p>

        {n.target && 'body_preview' in n.target && n.target.body_preview && (
          <p className="text-text-secondary text-[0.875rem] mt-1 line-clamp-2 break-words">
            {n.target.body_preview}
          </p>
        )}

        {n.target === null &&
          (n.type === 'like_post' ||
            n.type === 'comment_post' ||
            n.type === 'like_comment' ||
            n.type === 'reply_comment' ||
            n.type === 'repost_post') && (
            <p className="text-text-secondary text-[0.875rem] italic mt-1">
              Nội dung đã bị xoá
            </p>
          )}
      </div>
    </div>
  )
}
