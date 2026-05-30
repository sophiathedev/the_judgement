'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { BadgeCheck, MessageCircle, Repeat2, Heart, BarChart3, Upload, Play, Bookmark, X } from 'lucide-react'
import { renderHashtagContent } from '@/lib/render-content'
import { likePost, unlikePost, bookmarkPost, unbookmarkPost, repostPost, unrepostPost, avatarSrc, type ApiMedia } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import { Avatar } from '@/components/common/Avatar'
import { CommentSection } from './CommentSection'
import { PollWidget } from './PollWidget'
import { PostComposer } from './PostComposer'
import { QuotedPostCard } from './QuotedPostCard'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Post {
  id: number
  userId: number
  name: string
  username: string
  initials: string
  avatarColor: string
  avatarUrl?: string | null
  time: string
  content: string
  replies: number
  reposts: number
  likes: number
  likedByMe?: boolean
  commentsCount: number
  views: number
  verified?: boolean
  hashtags?: string[]
  poll?: import('@/lib/post-utils').PollCard
  media?: ApiMedia[]
  bookmarks: number
  bookmarkedByMe?: boolean
  repostedByMe?: boolean
  repostOf?: Post | null
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function fmt(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'Tr'
  if (n >= 1_000)     return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'N'
  return n.toString()
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function VerifiedIcon() {
  return <BadgeCheck size={18} className="shrink-0 text-twitter-500" fill="#1d9bf0" stroke="#fff" />
}

// ─── Media grid ───────────────────────────────────────────────────────────────

function MediaGrid({ media }: { media: ApiMedia[] }) {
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
      className={`mt-3 grid gap-1 rounded-2xl overflow-hidden border border-border ${gridCls}`}
      onClick={e => e.stopPropagation()}
    >
      {media.map((m, i) => {
        const isWide = count === 3 && i === 0
        const src = avatarSrc(m.url) ?? m.url
        return (
          <div
            key={m.id}
            className={`relative bg-surface ${isWide ? 'row-span-2' : ''}`}
            style={{ aspectRatio: count === 1 ? '16 / 9' : '1 / 1' }}
          >
            {m.kind === 'image' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
            ) : (
              <video
                src={src}
                className="w-full h-full object-cover"
                controls
                playsInline
                preload="metadata"
              />
            )}
            {m.kind === 'video' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Play size={48} className="text-white drop-shadow-lg" fill="currentColor" />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Action button ────────────────────────────────────────────────────────────
// Icon + count sit inside a single hover-pill — matches Twitter exactly.

interface ActionBtnProps {
  children: React.ReactNode
  count?: string | number
  hoverColor: string   // e.g. 'text-twitter-500 hover:bg-twitter-500/10'
  active?: boolean
  onClick?: (e: React.MouseEvent) => void
  noCount?: boolean
  disabled?: boolean
}

function ActionBtn({ children, count, hoverColor, active, onClick, noCount, disabled }: ActionBtnProps) {
  // Active state cần class non-hover (vd. "text-pink-500"), không phải "hover:text-pink-500"
  const activeClass = hoverColor.split(' ')[0].replace(/^hover:/, '')

  return (
    <button
      onClick={onClick ?? (e => e.stopPropagation())}
      disabled={disabled}
      className={`
        flex items-center gap-[3px] px-2 py-[7px] -mx-2 rounded-full
        transition-colors select-none
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        ${active ? activeClass : 'text-text-secondary'}
        ${disabled ? '' : hoverColor}
      `}
    >
      {children}
      {!noCount && count !== undefined && (
        <span className="text-[13px] leading-none tabular-nums">{count}</span>
      )}
    </button>
  )
}

// ─── Repost composer modal ───────────────────────────────────────────────────

interface RepostModalProps {
  quoted: Post
  onClose: () => void
  onSubmit: (body: string) => Promise<void>
}

function RepostModal({ quoted, onClose, onSubmit }: RepostModalProps) {
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (loading) return
    setLoading(true)
    setError(null)
    try {
      await onSubmit(content.trim())
      onClose()
    } catch (err: unknown) {
      const apiErr = err as Record<string, unknown>
      const msg = typeof apiErr?.detail === 'string'
        ? apiErr.detail
        : typeof apiErr?.error === 'string'
          ? apiErr.error
          : 'Đăng lại thất bại'
      setError(msg)
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-16 px-4 cursor-default"
      onClick={onClose}
    >
      <div
        className="bg-background border border-border rounded-2xl w-full max-w-xl p-4 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={onClose}
            className="p-2 -ml-2 rounded-full hover:bg-surface cursor-pointer text-text-primary"
            aria-label="Đóng"
          >
            <X size={20} />
          </button>
          <span className="text-text-primary font-bold">Đăng lại</span>
          <span className="w-9" />
        </div>

        <PostComposer
          content={content}
          setContent={setContent}
          poll={null}
          setPoll={() => {}}
          placeholder="Thêm bình luận (tuỳ chọn)..."
          alwaysExpanded
          autoFocus
          allowPoll={false}
          allowMedia={false}
          showGlobe={false}
          loading={loading}
          errorMessage={error}
          primaryAction={{
            label: 'Đăng lại',
            loadingLabel: 'Đang đăng lại...',
            onClick: handleSubmit,
            alwaysEnabled: true,
          }}
        />

        <div className="-mt-2">
          <QuotedPostCard post={quoted} />
        </div>
      </div>
    </div>
  )
}

// ─── Post card ────────────────────────────────────────────────────────────────

export function PostCard({ post, delay = 0 }: { post: Post; delay?: number }) {
  const { user } = useAuth()
  const isRepost = !!post.repostOf
  const [liked,         setLiked]         = useState(post.likedByMe ?? false)
  const [likesCount,    setLikesCount]    = useState(post.likes)
  const [bookmarked,    setBookmarked]    = useState(post.bookmarkedByMe ?? false)
  const [bookmarksCount, setBookmarksCount] = useState(post.bookmarks)
  const [reposted,      setReposted]      = useState(post.repostedByMe ?? false)
  const [repostsCount,  setRepostsCount]  = useState(post.reposts)
  const [commentsDelta, setCommentsDelta] = useState(0)
  const [commentsOpen,  setCommentsOpen]  = useState(false)
  const [repostModalOpen, setRepostModalOpen] = useState(false)
  const commentsCount = Math.max(0, post.commentsCount + commentsDelta)
  // Ref (không gây re-run effect) để effect sync prop bỏ qua khi đang có optimistic request
  const pendingRef = useRef(false)
  const bookmarkPendingRef = useRef(false)
  const repostPendingRef = useRef(false)

  // Đồng bộ state khi parent refetch — vd: server-side fetch ban đầu không có auth
  // trả liked_by_me=false, client refetch sau khi user load xong trả giá trị đúng.
  useEffect(() => {
    if (pendingRef.current) return
    setLiked(post.likedByMe ?? false)
    setLikesCount(post.likes)
  }, [post.likedByMe, post.likes])

  useEffect(() => {
    if (bookmarkPendingRef.current) return
    setBookmarked(post.bookmarkedByMe ?? false)
    setBookmarksCount(post.bookmarks)
  }, [post.bookmarkedByMe, post.bookmarks])

  useEffect(() => {
    if (repostPendingRef.current) return
    setReposted(post.repostedByMe ?? false)
    setRepostsCount(post.reposts)
  }, [post.repostedByMe, post.reposts])

  async function handleToggleLike(e: React.MouseEvent) {
    e.stopPropagation()
    if (!user || pendingRef.current) return

    // Optimistic update
    const nextLiked = !liked
    setLiked(nextLiked)
    setLikesCount(c => Math.max(0, c + (nextLiked ? 1 : -1)))
    pendingRef.current = true

    try {
      const res = nextLiked ? await likePost(post.id) : await unlikePost(post.id)
      // Đồng bộ với server (xử lý race condition giữa optimistic & server state)
      setLiked(res.liked)
      setLikesCount(res.likes_count)
    } catch {
      // Rollback
      setLiked(liked)
      setLikesCount(c => Math.max(0, c + (nextLiked ? -1 : 1)))
    } finally {
      pendingRef.current = false
    }
  }

  async function handleToggleBookmark(e: React.MouseEvent) {
    e.stopPropagation()
    if (!user || bookmarkPendingRef.current) return

    const nextBookmarked = !bookmarked
    setBookmarked(nextBookmarked)
    setBookmarksCount(c => Math.max(0, c + (nextBookmarked ? 1 : -1)))
    bookmarkPendingRef.current = true

    try {
      const res = nextBookmarked
        ? await bookmarkPost(post.id)
        : await unbookmarkPost(post.id)
      setBookmarked(res.bookmarked)
      setBookmarksCount(res.bookmarks_count)

      if (!res.bookmarked) {
        window.dispatchEvent(new CustomEvent('post-unbookmarked', { detail: post.id }))
      }
    } catch {
      setBookmarked(bookmarked)
      setBookmarksCount(c => Math.max(0, c + (nextBookmarked ? -1 : 1)))
    } finally {
      bookmarkPendingRef.current = false
    }
  }

  // Click nút Repost:
  // - Nếu đã repost → undo ngay (optimistic).
  // - Nếu chưa → mở modal composer.
  // Repost luôn áp dụng cho bài GỐC: nếu post hiện tại là repost thì dùng repostOf.id.
  function handleRepostClick(e: React.MouseEvent) {
    e.stopPropagation()
    if (!user || repostPendingRef.current) return
    // Bài gốc đã là repost? Không cho repost lồng.
    if (isRepost) return

    if (reposted) {
      doUnrepost()
    } else {
      setRepostModalOpen(true)
    }
  }

  async function doUnrepost() {
    repostPendingRef.current = true
    setReposted(false)
    setRepostsCount(c => Math.max(0, c - 1))

    try {
      const res = await unrepostPost(post.id)
      setReposted(res.reposted)
      setRepostsCount(res.reposts_count)
      window.dispatchEvent(new CustomEvent('post-unreposted', { detail: post.id }))
    } catch {
      setReposted(true)
      setRepostsCount(c => c + 1)
    } finally {
      repostPendingRef.current = false
    }
  }

  async function doRepost(body: string) {
    repostPendingRef.current = true
    setReposted(true)
    setRepostsCount(c => c + 1)

    try {
      const res = await repostPost(post.id, body)
      setReposted(res.reposted)
      setRepostsCount(res.reposts_count)
      window.dispatchEvent(new CustomEvent('post-reposted', { detail: post.id }))
    } catch (err) {
      setReposted(false)
      setRepostsCount(c => Math.max(0, c - 1))
      throw err
    } finally {
      repostPendingRef.current = false
    }
  }

  return (
    <>
      <article
        className="px-4 py-3 border-b border-border hover:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)] transition-colors cursor-pointer"
        style={{ animation: 'post-in 0.22s ease both', animationDelay: `${delay}ms` }}
      >
        {/* Header "X đã đăng lại" — chỉ hiện nếu post hiện tại là 1 repost */}
        {isRepost && (
          <div className="flex items-center gap-2 text-text-secondary text-[13px] font-bold mb-1 pl-[52px]">
            <Repeat2 size={14} />
            <Link
              href={`/users/${encodeURIComponent(post.username)}`}
              onClick={e => e.stopPropagation()}
              className="hover:underline cursor-pointer"
            >
              {post.name} đã đăng lại
            </Link>
          </div>
        )}

        <div className="flex gap-3">
          {/* Avatar */}
          <Link
            href={`/users/${encodeURIComponent(post.username)}`}
            onClick={e => e.stopPropagation()}
            className="mt-0.5 shrink-0 cursor-pointer"
          >
            <Avatar
              username={post.username}
              avatarUrl={post.avatarUrl}
              size={40}
              gradient={post.avatarColor}
            />
          </Link>

          <div className="flex-1 min-w-0">
            {/* Header */}
            <div className="flex items-center gap-1 flex-wrap leading-tight mb-0.5">
              <Link
                href={`/users/${encodeURIComponent(post.username)}`}
                className="font-bold text-text-primary text-[0.9375rem] hover:underline cursor-pointer"
              >
                {post.name}
              </Link>
              {post.verified && <VerifiedIcon />}
              <Link
                href={`/users/${encodeURIComponent(post.username)}`}
                className="text-text-secondary text-[0.9375rem] hover:underline cursor-pointer"
              >
                @{post.username}
              </Link>
              <span className="text-text-secondary select-none">·</span>
              <span className="text-text-secondary text-[0.9375rem] hover:underline cursor-pointer whitespace-nowrap">
                {post.time}
              </span>
            </div>

            {/* Content — caption của repost có thể rỗng, bỏ qua <p> khi đó */}
            {post.content && (
              <p className="text-text-primary text-[0.9375rem] leading-[1.5625] whitespace-pre-wrap break-words">
                {renderHashtagContent(post.content)}
              </p>
            )}

            {/* Media grid */}
            {post.media && post.media.length > 0 && <MediaGrid media={post.media} />}

            {/* Poll widget — giữa content & action row */}
            {post.poll && <PollWidget poll={post.poll} postUserId={post.userId} />}

            {/* Quoted card (bài gốc lồng trong repost) */}
            {isRepost && post.repostOf && <QuotedPostCard post={post.repostOf} />}

            {/* ── Action row ── */}
            <div className="flex items-center gap-6 mt-2">
              {/* Like — đặt đầu tiên */}
              <ActionBtn
                count={fmt(likesCount)}
                hoverColor="hover:text-pink-500 hover:bg-pink-500/10"
                active={liked}
                onClick={handleToggleLike}
              >
                <Heart size={18} strokeWidth={1.75} fill={liked ? 'currentColor' : 'none'} />
              </ActionBtn>

              {/* Reply / Comment toggle */}
              <ActionBtn
                count={fmt(commentsCount)}
                hoverColor="hover:text-twitter-500 hover:bg-twitter-500/10"
                active={commentsOpen}
                onClick={e => { e.stopPropagation(); setCommentsOpen(v => !v) }}
              >
                <MessageCircle size={18} strokeWidth={1.75} />
              </ActionBtn>

              {/* Repost — disable trên 1 bài đã là repost */}
              <ActionBtn
                count={fmt(repostsCount)}
                hoverColor="hover:text-emerald-400 hover:bg-emerald-400/10"
                active={reposted}
                onClick={handleRepostClick}
                disabled={isRepost}
              >
                <Repeat2 size={18} strokeWidth={1.75} />
              </ActionBtn>

              {/* Views */}
              <ActionBtn count={fmt(post.views)} hoverColor="hover:text-twitter-500 hover:bg-twitter-500/10">
                <BarChart3 size={18} strokeWidth={1.75} />
              </ActionBtn>

              {/* Bookmark */}
              <ActionBtn
                count={fmt(bookmarksCount)}
                hoverColor="hover:text-twitter-500 hover:bg-twitter-500/10"
                active={bookmarked}
                onClick={handleToggleBookmark}
              >
                <Bookmark size={18} strokeWidth={1.75} fill={bookmarked ? 'currentColor' : 'none'} />
              </ActionBtn>

              {/* Share — no count */}
              <ActionBtn noCount hoverColor="hover:text-twitter-500 hover:bg-twitter-500/10">
                <Upload size={18} strokeWidth={1.75} />
              </ActionBtn>
            </div>

            {/* Comment section — expand inline khi user bấm Reply icon */}
            {commentsOpen && (
              <div
                className="mt-3 border-t border-border -mx-4"
                style={{ animation: 'post-in 0.22s ease both' }}
              >
                <CommentSection
                  postId={post.id}
                  onCountChange={delta => setCommentsDelta(c => c + delta)}
                />
              </div>
            )}
          </div>
        </div>
      </article>

      {repostModalOpen && (
        <RepostModal
          quoted={post}
          onClose={() => setRepostModalOpen(false)}
          onSubmit={doRepost}
        />
      )}
    </>
  )
}
