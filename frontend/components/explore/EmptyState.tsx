'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  followUser,
  listFollowSuggestions,
  listTrendingHashtags,
  type ApiFollowSuggestion,
  type ApiHashtag,
} from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'
import { useAuth } from '@/hooks/useAuth'

function avatarGradient(username: string) {
  const gradients = [
    'from-blue-500 to-cyan-400',
    'from-purple-500 to-pink-500',
    'from-emerald-500 to-teal-400',
    'from-twitter-500 to-blue-400',
  ]
  const index =
    username.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % gradients.length
  return gradients[index]
}

function displayName(username: string) {
  return (
    username
      .split('_')
      .filter(Boolean)
      .map(p => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ') || username
  )
}

function TrendingRow({ hashtag, rank }: { hashtag: ApiHashtag; rank: number }) {
  return (
    <Link
      href={`/hashtag/${encodeURIComponent(hashtag.name)}`}
      className="block px-4 py-3 hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors cursor-pointer"
    >
      <p className="text-text-secondary text-[0.8125rem] leading-[1.25]">
        {rank} · Đang thịnh hành
      </p>
      <p className="text-text-primary font-bold text-[0.9375rem] mt-0.5 truncate">
        #{hashtag.name}
      </p>
      {typeof hashtag.posts_count === 'number' && (
        <p className="text-text-secondary text-[0.8125rem] mt-0.5">
          {hashtag.posts_count.toLocaleString('vi-VN')} bài viết
        </p>
      )}
    </Link>
  )
}

function SuggestionRow({
  user,
  pending,
  onFollow,
}: {
  user: ApiFollowSuggestion
  pending: boolean
  onFollow: (u: ApiFollowSuggestion) => void
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors">
      <Link
        href={`/users/${encodeURIComponent(user.username)}`}
        className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
      >
        <Avatar
          username={user.username}
          avatarUrl={user.avatar_url}
          size={40}
          gradient={avatarGradient(user.username)}
        />
        <div className="min-w-0">
          <p className="text-text-primary font-bold text-[0.9375rem] truncate leading-tight">
            {displayName(user.username)}
          </p>
          <p className="text-text-secondary text-[0.9375rem] truncate">@{user.username}</p>
          <p className="text-text-secondary text-[0.8125rem] truncate mt-0.5">{user.reason}</p>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => onFollow(user)}
        disabled={pending}
        className="shrink-0 px-4 py-1.5 rounded-full text-[0.9375rem] font-bold transition-all cursor-pointer bg-text-primary text-background hover:opacity-85 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {pending ? 'Đang...' : 'Theo dõi'}
      </button>
    </div>
  )
}

function SectionSkeleton() {
  return (
    <div className="px-4 py-3 flex flex-col gap-1.5 animate-pulse">
      <div className="h-3 w-24 bg-border rounded-full" />
      <div className="h-4 w-40 bg-border rounded-full" />
      <div className="h-3 w-20 bg-border rounded-full" />
    </div>
  )
}

export function EmptyState() {
  const { user } = useAuth()
  const [trending, setTrending] = useState<ApiHashtag[] | null>(null)
  const [suggestions, setSuggestions] = useState<ApiFollowSuggestion[] | null>(null)
  const [pendingFollow, setPendingFollow] = useState<string | null>(null)

  useEffect(() => {
    listTrendingHashtags()
      .then(setTrending)
      .catch(() => setTrending([]))
  }, [])

  useEffect(() => {
    if (!user) {
      setSuggestions([])
      return
    }
    listFollowSuggestions(5)
      .then(setSuggestions)
      .catch(() => setSuggestions([]))
  }, [user])

  async function handleFollow(target: ApiFollowSuggestion) {
    if (pendingFollow) return
    setPendingFollow(target.username)
    try {
      await followUser(target.username)
      setSuggestions(curr => curr?.filter(s => s.username !== target.username) ?? null)
    } catch {
      // Giữ nguyên để user thử lại
    } finally {
      setPendingFollow(null)
    }
  }

  return (
    <div className="flex flex-col">
      <section>
        <h2 className="text-[1.25rem] font-black text-text-primary px-4 pt-4 pb-1">
          Đang thịnh hành
        </h2>
        {trending === null ? (
          Array.from({ length: 5 }).map((_, i) => <SectionSkeleton key={i} />)
        ) : trending.length === 0 ? (
          <p className="px-4 py-6 text-text-secondary text-[0.9375rem]">
            Chưa có hashtag thịnh hành.
          </p>
        ) : (
          trending.slice(0, 10).map((h, i) => (
            <TrendingRow key={h.name} hashtag={h} rank={i + 1} />
          ))
        )}
      </section>

      {user && (
        <section className="border-t border-border">
          <h2 className="text-[1.25rem] font-black text-text-primary px-4 pt-4 pb-1">
            Gợi ý theo dõi
          </h2>
          {suggestions === null ? (
            Array.from({ length: 3 }).map((_, i) => <SectionSkeleton key={i} />)
          ) : suggestions.length === 0 ? (
            <p className="px-4 py-6 text-text-secondary text-[0.9375rem]">
              Chưa có gợi ý phù hợp.
            </p>
          ) : (
            suggestions.map(s => (
              <SuggestionRow
                key={s.id}
                user={s}
                pending={pendingFollow === s.username}
                onFollow={handleFollow}
              />
            ))
          )}
        </section>
      )}
    </div>
  )
}
