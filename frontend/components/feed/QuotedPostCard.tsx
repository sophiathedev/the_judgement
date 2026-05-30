'use client'

import { useRouter } from 'next/navigation'
import { BadgeCheck, Play } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { renderHashtagContent } from '@/lib/render-content'
import { avatarSrc, type ApiMedia } from '@/lib/api'
import type { Post } from './PostCard'

// Mini media grid cho card lồng — gọn hơn MediaGrid full.
function QuotedMediaGrid({ media }: { media: ApiMedia[] }) {
  if (media.length === 0) return null

  const count = media.length
  const gridCls =
    count === 1
      ? 'grid-cols-1'
      : count === 2
        ? 'grid-cols-2'
        : 'grid-cols-2 grid-rows-2'

  return (
    <div
      className={`mt-2 grid gap-0.5 rounded-xl overflow-hidden border border-border ${gridCls}`}
      onClick={e => e.stopPropagation()}
    >
      {media.slice(0, 4).map((m, i) => {
        const isWide = count === 3 && i === 0
        const src = avatarSrc(m.url) ?? m.url
        return (
          <div
            key={m.id}
            className={`relative bg-surface ${isWide ? 'row-span-2' : ''}`}
            style={{ aspectRatio: count === 1 ? '16 / 9' : '1 / 1', maxHeight: count === 1 ? 240 : undefined }}
          >
            {m.kind === 'image' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
            ) : (
              <div className="w-full h-full relative">
                <video src={src} className="w-full h-full object-cover" preload="metadata" muted />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <Play size={32} className="text-white drop-shadow-lg" fill="currentColor" />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function QuotedPostCard({ post }: { post: Post }) {
  const router = useRouter()
  // Dùng <div> + programmatic navigation vì content có thể chứa <Link> của hashtag —
  // <a> lồng <a> sẽ vỡ hydration.
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={e => {
        e.stopPropagation()
        router.push(`/posts/${post.id}`)
      }}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          router.push(`/posts/${post.id}`)
        }
      }}
      className="block mt-3 border border-border rounded-2xl p-3 hover:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)] transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-2 flex-wrap leading-tight">
        <Avatar
          username={post.username}
          avatarUrl={post.avatarUrl}
          size={20}
          gradient={post.avatarColor}
        />
        <span className="font-bold text-text-primary text-[14px] truncate">
          {post.name}
        </span>
        {post.verified && (
          <BadgeCheck size={14} className="shrink-0 text-twitter-500" fill="#1d9bf0" stroke="#fff" />
        )}
        <span className="text-text-secondary text-[14px] truncate">@{post.username}</span>
        <span className="text-text-secondary select-none">·</span>
        <span className="text-text-secondary text-[14px] whitespace-nowrap">{post.time}</span>
      </div>

      {post.content && (
        <p className="text-text-primary text-[14px] leading-[1.45] mt-1 whitespace-pre-wrap break-words line-clamp-6">
          {renderHashtagContent(post.content)}
        </p>
      )}

      {post.media && post.media.length > 0 && <QuotedMediaGrid media={post.media} />}
    </div>
  )
}
