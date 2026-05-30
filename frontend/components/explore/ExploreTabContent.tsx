'use client'

import { useEffect, useState } from 'react'
import {
  searchPosts,
  searchTop,
  searchUsers,
  searchHashtagsAll,
  type ApiHashtag,
  type ApiPost,
  type ApiSearchTop,
  type ApiSearchUser,
} from '@/lib/api'
import { PostCard } from '@/components/feed/PostCard'
import { toPostCard } from '@/lib/post-utils'
import { EmptyState } from './EmptyState'
import { UserResultCard } from './UserResultCard'
import { HashtagResultCard } from './HashtagResultCard'
import type { TabKey } from './ExploreSearchHeader'

interface Props {
  q: string
  tab: TabKey
  onTabChange: (k: TabKey) => void
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

function EmptyPrompt({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
      <p className="text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
        {label}
      </p>
    </div>
  )
}

function NoResults({ q }: { q: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
      <h2 className="text-[1.5rem] font-black text-text-primary tracking-tight">
        Không tìm thấy kết quả
      </h2>
      <p className="mt-2 text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
        Không có gì khớp với “{q}”. Thử từ khoá khác xem nhé.
      </p>
    </div>
  )
}

function SectionHeader({
  title,
  onMore,
}: {
  title: string
  onMore?: () => void
}) {
  return (
    <div className="flex items-center justify-between px-4 pt-4 pb-1">
      <h2 className="text-[1.25rem] font-black text-text-primary">{title}</h2>
      {onMore && (
        <button
          type="button"
          onClick={onMore}
          className="text-twitter-500 text-[0.875rem] hover:underline cursor-pointer"
        >
          Xem thêm
        </button>
      )}
    </div>
  )
}

// ─── Tab: Cho bạn ─────────────────────────────────────────────────────────────

function TopTab({ q, onTabChange }: { q: string; onTabChange: (k: TabKey) => void }) {
  const [data, setData] = useState<ApiSearchTop | null>(null)

  useEffect(() => {
    setData(null)
    let cancelled = false
    searchTop(q)
      .then(d => {
        if (!cancelled) setData(d)
      })
      .catch(() => {
        if (!cancelled) setData({ posts: [], users: [], hashtags: [] })
      })
    return () => {
      cancelled = true
    }
  }, [q])

  if (data === null) return <Spinner />
  const empty =
    data.posts.length === 0 && data.users.length === 0 && data.hashtags.length === 0
  if (empty) return <NoResults q={q} />

  return (
    <div className="flex flex-col">
      {data.users.length > 0 && (
        <section>
          <SectionHeader title="Người dùng" onMore={() => onTabChange('users')} />
          {data.users.slice(0, 3).map(u => (
            <UserResultCard key={u.id} user={u} />
          ))}
        </section>
      )}

      {data.hashtags.length > 0 && (
        <section className="border-t border-border">
          <SectionHeader title="Hashtag" onMore={() => onTabChange('hashtags')} />
          {data.hashtags.slice(0, 5).map(h => (
            <HashtagResultCard key={h.name} hashtag={h} />
          ))}
        </section>
      )}

      {data.posts.length > 0 && (
        <section className="border-t border-border">
          <SectionHeader title="Bài viết" onMore={() => onTabChange('posts')} />
          {data.posts.slice(0, 5).map((p, i) => (
            <PostCard key={p.id} post={toPostCard(p)} delay={i * 40} />
          ))}
        </section>
      )}
    </div>
  )
}

// ─── Tab: Bài viết ────────────────────────────────────────────────────────────

function PostsTab({ q }: { q: string }) {
  const [posts, setPosts] = useState<ApiPost[] | null>(null)

  useEffect(() => {
    setPosts(null)
    let cancelled = false
    searchPosts(q)
      .then(p => {
        if (!cancelled) setPosts(p)
      })
      .catch(() => {
        if (!cancelled) setPosts([])
      })
    return () => {
      cancelled = true
    }
  }, [q])

  if (posts === null) return <Spinner />
  if (posts.length === 0) return <NoResults q={q} />
  return (
    <>
      {posts.map((p, i) => (
        <PostCard key={p.id} post={toPostCard(p)} delay={i * 30} />
      ))}
    </>
  )
}

// ─── Tab: Người dùng ──────────────────────────────────────────────────────────

function UsersTab({ q }: { q: string }) {
  const [users, setUsers] = useState<ApiSearchUser[] | null>(null)

  useEffect(() => {
    setUsers(null)
    let cancelled = false
    searchUsers(q)
      .then(u => {
        if (!cancelled) setUsers(u)
      })
      .catch(() => {
        if (!cancelled) setUsers([])
      })
    return () => {
      cancelled = true
    }
  }, [q])

  if (users === null) return <Spinner />
  if (users.length === 0) return <NoResults q={q} />
  return (
    <>
      {users.map(u => (
        <UserResultCard key={u.id} user={u} />
      ))}
    </>
  )
}

// ─── Tab: Hashtag ─────────────────────────────────────────────────────────────

function HashtagsTab({ q }: { q: string }) {
  const [hashtags, setHashtags] = useState<ApiHashtag[] | null>(null)

  useEffect(() => {
    setHashtags(null)
    let cancelled = false
    searchHashtagsAll(q, 30)
      .then(h => {
        if (!cancelled) setHashtags(h)
      })
      .catch(() => {
        if (!cancelled) setHashtags([])
      })
    return () => {
      cancelled = true
    }
  }, [q])

  if (hashtags === null) return <Spinner />
  if (hashtags.length === 0) return <NoResults q={q} />
  return (
    <>
      {hashtags.map(h => (
        <HashtagResultCard key={h.name} hashtag={h} />
      ))}
    </>
  )
}

// ─── Switch ───────────────────────────────────────────────────────────────────

export function ExploreTabContent({ q, tab, onTabChange }: Props) {
  if (q === '') {
    if (tab === 'top') return <EmptyState />
    const label =
      tab === 'posts'
        ? 'Hãy nhập từ khoá để tìm bài viết.'
        : tab === 'users'
          ? 'Hãy nhập từ khoá để tìm người dùng.'
          : 'Hãy nhập từ khoá để tìm hashtag.'
    return <EmptyPrompt label={label} />
  }

  switch (tab) {
    case 'top':
      return <TopTab q={q} onTabChange={onTabChange} />
    case 'posts':
      return <PostsTab q={q} />
    case 'users':
      return <UsersTab q={q} />
    case 'hashtags':
      return <HashtagsTab q={q} />
  }
}
