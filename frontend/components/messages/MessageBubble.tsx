'use client'

import type { ApiMessage, ApiMessageMedia } from '@/lib/api'
import { formatMessageTime } from './formatTime'

interface Props {
  message: ApiMessage
  isMine: boolean
  showTime?: boolean
  pending?: boolean
}

function gridCols(n: number): string {
  if (n <= 1) return 'grid-cols-1'
  if (n === 2) return 'grid-cols-2'
  return 'grid-cols-2'
}

function MediaTile({ media }: { media: ApiMessageMedia }) {
  if (media.kind === 'video') {
    return (
      <video
        src={media.url}
        controls
        playsInline
        preload="metadata"
        className="w-full h-full max-h-[360px] object-cover bg-black"
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={media.url}
      alt=""
      loading="lazy"
      className="w-full h-full object-cover bg-surface"
    />
  )
}

export function MessageBubble({ message, isMine, showTime = true, pending = false }: Props) {
  const hasMedia = message.media && message.media.length > 0
  const hasBody = message.body && message.body.trim().length > 0
  const cols = hasMedia ? gridCols(message.media.length) : ''

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} px-4`}>
      <div
        className={`max-w-[75%] flex flex-col gap-1 ${
          isMine ? 'items-end' : 'items-start'
        }`}
      >
        {hasMedia && (
          <div
            className={`grid ${cols} gap-0.5 rounded-2xl overflow-hidden border border-border max-w-[320px] ${
              message.media.length === 1 ? 'w-fit' : 'w-[320px]'
            }`}
          >
            {message.media.map(m => (
              <div
                key={m.id}
                className={`relative ${
                  message.media.length === 3 && m === message.media[0]
                    ? 'row-span-2'
                    : ''
                } ${
                  message.media.length === 1
                    ? 'min-h-[120px] max-h-[360px]'
                    : 'aspect-square'
                }`}
              >
                <MediaTile media={m} />
              </div>
            ))}
          </div>
        )}

        {hasBody && (
          <div
            className={`px-3.5 py-2 rounded-2xl text-[0.9375rem] leading-snug break-words whitespace-pre-wrap ${
              isMine
                ? 'bg-twitter-500 text-white rounded-br-md'
                : 'bg-surface text-text-primary rounded-bl-md'
            } ${pending ? 'opacity-60' : ''}`}
          >
            {message.body}
          </div>
        )}

        {showTime && (
          <span className="px-1 text-[11px] text-text-secondary tabular-nums">
            {pending ? 'Đang gửi…' : formatMessageTime(message.inserted_at)}
          </span>
        )}
      </div>
    </div>
  )
}
