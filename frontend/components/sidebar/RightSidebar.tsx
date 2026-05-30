'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { Search, MoreHorizontal } from 'lucide-react'
import {
  followUser,
  listFollowSuggestions,
  listTrendingHashtags,
  type ApiFollowSuggestion,
  type ApiHashtag,
} from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'
import { useAuth } from '@/hooks/useAuth'

const FOOTER_LINKS = ['Điều khoản', 'Bảo mật', 'Cookie', 'Trợ năng', 'Quảng cáo', 'Thêm ···']

// ─── Search bar ───────────────────────────────────────────────────────────────

function SearchBar() {
  const router = useRouter()
  const [focused, setFocused] = useState(false)
  const [value, setValue] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const q = value.trim()
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore')
  }

  return (
    <form onSubmit={submit} className="relative">
      <div className={`absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${focused ? 'text-twitter-500' : 'text-text-secondary'}`}>
        <Search size={18} strokeWidth={2} />
      </div>
      <input
        type="text"
        placeholder="Tìm kiếm"
        value={value}
        onChange={e => setValue(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`
          w-full rounded-full py-3 pl-12 pr-5 text-[0.9375rem]
          text-text-primary placeholder:text-text-secondary
          outline-none transition-all cursor-text
          ${focused
            ? 'bg-background ring-1 ring-twitter-500 shadow-[0_0_0_1px_#1d9bf0]'
            : 'bg-surface hover:bg-surface/80'
          }
        `}
      />
    </form>
  )
}

// ─── Trending item ────────────────────────────────────────────────────────────

function TrendingItem({ hashtag, rank }: { hashtag: ApiHashtag; rank: number }) {
  return (
    <Link
      href={`/hashtag/${encodeURIComponent(hashtag.name)}`}
      className="flex items-start justify-between gap-2 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors cursor-pointer group"
    >
      <div className="min-w-0">
        <p className="text-text-secondary text-[0.8125rem] leading-[1.25]">
          {rank} · Đang thịnh hành
        </p>
        <p className="text-text-primary font-bold text-[0.9375rem] mt-0.5 truncate">
          #{hashtag.name}
        </p>
        <p className="text-text-secondary text-[0.8125rem] mt-0.5">
          {hashtag.posts_count?.toLocaleString('vi-VN')} bài viết
        </p>
      </div>
      <button
        aria-label="Thêm tùy chọn"
        onClick={e => e.preventDefault()}
        className="opacity-0 group-hover:opacity-100 mt-1 p-1.5 rounded-full hover:bg-twitter-500/10 text-text-secondary hover:text-twitter-500 transition-all cursor-pointer shrink-0"
      >
        <MoreHorizontal size={18} />
      </button>
    </Link>
  )
}

function TrendingSkeleton() {
  return (
    <div className="px-4 py-3 flex flex-col gap-1.5">
      <div className="h-3 w-24 bg-border rounded-full animate-pulse" />
      <div className="h-4 w-32 bg-border rounded-full animate-pulse" />
      <div className="h-3 w-20 bg-border rounded-full animate-pulse" />
    </div>
  )
}

// ─── Follow suggestion ────────────────────────────────────────────────────────

function avatarGradient(username: string) {
  const gradients = [
    'from-blue-500 to-cyan-400',
    'from-purple-500 to-pink-500',
    'from-emerald-500 to-teal-400',
    'from-twitter-500 to-blue-400',
  ]
  const index = username.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % gradients.length
  return gradients[index]
}

function displayName(username: string) {
  return username
    .split('_')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || username
}

function SuggestionItem({
  user,
  pending,
  onFollow,
}: {
  user: ApiFollowSuggestion
  pending: boolean
  onFollow: (username: string) => void
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors group">
      <Link href={`/users/${encodeURIComponent(user.username)}`} className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
        <Avatar
          username={user.username}
          avatarUrl={user.avatar_url}
          size={40}
          gradient={avatarGradient(user.username)}
        />
        <div className="min-w-0">
          <p className="text-text-primary font-bold text-[0.9375rem] truncate leading-tight">{displayName(user.username)}</p>
          <p className="text-text-secondary text-[0.9375rem] truncate">@{user.username}</p>
          <p className="text-text-secondary text-[0.8125rem] truncate mt-0.5">{user.reason}</p>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => onFollow(user.username)}
        disabled={pending}
        className="shrink-0 px-4 py-1.5 rounded-full text-[0.9375rem] font-bold transition-all cursor-pointer bg-text-primary text-background hover:opacity-85 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {pending ? 'Đang...' : 'Theo dõi'}
      </button>
    </div>
  )
}

function SuggestionSkeleton() {
  return (
    <div className="px-4 py-3 flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-border animate-pulse shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="h-4 w-28 bg-border rounded-full animate-pulse" />
        <div className="h-3 w-20 bg-border rounded-full animate-pulse" />
      </div>
      <div className="h-8 w-20 bg-border rounded-full animate-pulse" />
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function RightSidebar() {
  const { user } = useAuth()
  const [trending, setTrending] = useState<ApiHashtag[]>([])
  const [loading,  setLoading]  = useState(true)
  const [suggestions, setSuggestions] = useState<ApiFollowSuggestion[]>([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(true)
  const [pendingFollow, setPendingFollow] = useState<string | null>(null)

  useEffect(() => {
    listTrendingHashtags()
      .then(setTrending)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!user) {
      setSuggestions([])
      setSuggestionsLoading(false)
      return
    }
    setSuggestionsLoading(true)
    listFollowSuggestions(3)
      .then(setSuggestions)
      .catch(() => setSuggestions([]))
      .finally(() => setSuggestionsLoading(false))
  }, [user])

  async function handleFollow(username: string) {
    if (pendingFollow) return
    setPendingFollow(username)
    try {
      await followUser(username)
      setSuggestions(current => current.filter(user => user.username !== username))
    } catch {
      // Giữ nguyên danh sách để người dùng có thể thử lại.
    } finally {
      setPendingFollow(null)
    }
  }

  return (
    <aside className="hidden xl:flex flex-col w-[350px] shrink-0 sticky top-0 h-screen overflow-y-auto pt-2 pb-8 pl-6 pr-4 gap-4">
      <SearchBar />

      {/* Trending hashtags */}
      <div className="bg-surface rounded-2xl overflow-hidden">
        <h2 className="text-[1.25rem] font-black text-text-primary px-4 pt-4 pb-1">Đang thịnh hành</h2>
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => <TrendingSkeleton key={i} />)
        ) : trending.length === 0 ? (
          <p className="px-4 py-3 text-text-secondary text-[0.9375rem]">Chưa có hashtag nào.</p>
        ) : (
          trending.slice(0, 5).map((tag, i) => (
            <TrendingItem key={tag.name} hashtag={tag} rank={i + 1} />
          ))
        )}
        {!loading && trending.length > 5 && (
          <Link
            href="/explore"
            className="block px-4 py-3 text-twitter-500 text-[0.9375rem] hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors cursor-pointer"
          >
            Xem thêm
          </Link>
        )}
      </div>

      {/* Who to follow — chỉ hiển thị khi đã đăng nhập */}
      {user && (
        <div className="bg-surface rounded-2xl overflow-hidden">
          <h2 className="text-[1.25rem] font-black text-text-primary px-4 pt-4 pb-1">Gợi ý theo dõi</h2>
          {suggestionsLoading ? (
            Array.from({ length: 3 }).map((_, i) => <SuggestionSkeleton key={i} />)
          ) : suggestions.length === 0 ? (
            <p className="px-4 py-3 text-text-secondary text-[0.9375rem]">Chưa có gợi ý phù hợp.</p>
          ) : (
            suggestions.map(s => (
              <SuggestionItem
                key={s.id}
                user={s}
                pending={pendingFollow === s.username}
                onFollow={handleFollow}
              />
            ))
          )}
          {!suggestionsLoading && suggestions.length > 0 && (
            <Link
              href="/connect"
              className="block px-4 py-3 text-twitter-500 text-[0.9375rem] hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors cursor-pointer"
            >
              Xem thêm
            </Link>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="px-1 flex flex-wrap gap-x-3 gap-y-1.5">
        {FOOTER_LINKS.map(link => (
          <a key={link} href="#" className="text-text-secondary text-[0.8125rem] hover:underline cursor-pointer">
            {link}
          </a>
        ))}
        <span className="text-text-secondary text-[0.8125rem] w-full mt-0.5">© 2025 TheJudgement</span>
      </div>
    </aside>
  )
}
