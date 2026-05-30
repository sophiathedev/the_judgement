'use client'

import Link from 'next/link'
import { Avatar } from '@/components/common/Avatar'
import type { ApiConversation } from '@/lib/api'
import { formatRelativeTime } from './formatTime'

interface Props {
  conversation: ApiConversation
  active?: boolean
}

export function ConversationListItem({ conversation: c, active = false }: Props) {
  const other = c.other_user
  const name = other?.username ?? 'Người dùng đã xoá'
  const unread = c.unread_count > 0

  return (
    <Link
      href={`/messages/${c.id}`}
      className={`flex gap-3 px-4 py-3 border-b border-border transition-colors cursor-pointer ${
        active ? 'bg-surface' : 'hover:bg-surface'
      }`}
    >
      {other ? (
        <Avatar username={other.username} avatarUrl={other.avatar_url} size={44} />
      ) : (
        <div className="w-11 h-11 rounded-full bg-border shrink-0" />
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`truncate text-[0.95rem] ${
              unread ? 'font-bold text-text-primary' : 'font-semibold text-text-primary'
            }`}
          >
            {name}
          </span>
          <span className="text-text-secondary text-[0.8125rem] shrink-0">
            {c.last_message_at ? `· ${formatRelativeTime(c.last_message_at)}` : ''}
          </span>

          {unread && (
            <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full bg-twitter-500 text-white text-[11px] font-bold leading-none tabular-nums">
              {c.unread_count > 99 ? '99+' : c.unread_count}
            </span>
          )}
        </div>

        <p
          className={`mt-0.5 text-[0.875rem] truncate ${
            unread ? 'text-text-primary' : 'text-text-secondary'
          }`}
        >
          {c.last_message_preview ?? <span className="italic">Bắt đầu cuộc trò chuyện</span>}
        </p>
      </div>
    </Link>
  )
}
