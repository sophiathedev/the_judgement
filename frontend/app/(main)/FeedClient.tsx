'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Users } from 'lucide-react'
import { PostCard, type Post } from '@/components/feed/PostCard'
import { ComposeBar } from '@/components/feed/ComposeBar'
import { listPosts, type ApiPost } from '@/lib/api'
import { toPostCard } from '@/lib/post-utils'
import { useAuth } from '@/hooks/useAuth'

type Tab = 'foryou' | 'following'

interface FeedState {
  userId: number | null
  posts: Post[]
  nextCursor: number | null
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'foryou',    label: 'Dành cho bạn' },
  { key: 'following', label: 'Đang theo dõi' },
]

export function FeedClient() {
  const { user, isLoading: authLoading } = useAuth()
  const [tab,    setTab]    = useState<Tab>('foryou')
  const [feedState, setFeedState] = useState<FeedState | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const currentUserId = user?.id ?? null
  const loading = authLoading || feedState?.userId !== currentUserId
  const posts = loading ? [] : feedState.posts
  const nextCursor = loading ? null : feedState.nextCursor

  const sentinelRef = useRef<HTMLDivElement | null>(null)
  // Ref để callback IntersectionObserver luôn đọc state mới nhất mà không
  // cần tái tạo observer mỗi lần state đổi.
  const loadMoreRef = useRef<() => void>(() => {})

  // Fetch trang đầu sau khi auth load xong
  useEffect(() => {
    if (authLoading) return

    let cancelled = false
    listPosts()
      .then(({ posts: apiPosts, next_cursor }) => {
        if (!cancelled) {
          setFeedState({
            userId: currentUserId,
            posts: apiPosts.map(toPostCard),
            nextCursor: next_cursor,
          })
        }
      })
      .catch(() => {})

    return () => { cancelled = true }
  }, [authLoading, currentUserId])

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || nextCursor == null) return
    setLoadingMore(true)
    try {
      const { posts: more, next_cursor } = await listPosts({ before: nextCursor })
      setFeedState(prev => {
        if (!prev) return prev
        const seen = new Set(prev.posts.map(p => p.id))
        const appended = more.map(toPostCard).filter(p => !seen.has(p.id))
        return {
          userId: prev.userId,
          posts: [...prev.posts, ...appended],
          nextCursor: next_cursor,
        }
      })
    } catch {
      // im lặng — user có thể scroll lại để retry
    } finally {
      setLoadingMore(false)
    }
  }, [loading, loadingMore, nextCursor])

  // Cập nhật ref mỗi lần loadMore thay đổi để observer luôn gọi version mới
  useEffect(() => {
    loadMoreRef.current = loadMore
  }, [loadMore])

  // Gắn IntersectionObserver vào sentinel
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) loadMoreRef.current()
      },
      { rootMargin: '600px 0px 0px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [tab, loading])

  const handleNewPost = useCallback((apiPost: ApiPost) => {
    setFeedState(prev => ({
      userId: currentUserId,
      posts: [toPostCard(apiPost), ...(prev?.posts ?? [])],
      nextCursor: prev?.nextCursor ?? null,
    }))
  }, [currentUserId])

  useEffect(() => {
    function onModalPost(e: Event) {
      handleNewPost((e as CustomEvent<ApiPost>).detail)
    }
    window.addEventListener('post-created', onModalPost)
    return () => window.removeEventListener('post-created', onModalPost)
  }, [handleNewPost])

  return (
    <div className="flex flex-col">
      {/* Sticky tabs */}
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md">
        <div className="flex">
          {TABS.map(({ key, label }) => {
            const active = tab === key
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`
                  relative flex-1 py-[17px] text-[0.9375rem] transition-colors cursor-pointer
                  hover:bg-[color-mix(in_srgb,var(--surface)_70%,transparent)]
                  ${active ? 'font-bold text-text-primary' : 'font-normal text-text-secondary'}
                `}
              >
                {label}
                {active && (
                  <span
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] rounded-full bg-twitter-500"
                    style={{ width: `${label.length * 8.5}px` }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Compose */}
      <ComposeBar onPost={handleNewPost} />

      {/* Feed */}
      {tab === 'foryou' ? (
        loading ? (
          <div className="flex justify-center py-16">
            <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
            <p className="text-text-secondary text-[0.9375rem]">Chưa có bài viết nào. Hãy là người đầu tiên!</p>
          </div>
        ) : (
          <>
            {posts.map((post, i) => (
              <PostCard key={post.id} post={post} delay={i < 10 ? i * 40 : 0} />
            ))}

            {/* Sentinel + footer trạng thái */}
            {nextCursor != null ? (
              <div ref={sentinelRef} className="flex justify-center py-8">
                {loadingMore && (
                  <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
                )}
              </div>
            ) : (
              <div className="py-10 text-center text-text-secondary text-[0.875rem]">
                Bạn đã xem hết bài viết.
              </div>
            )}
          </>
        )
      ) : (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <div className="w-[88px] h-[88px] rounded-full bg-twitter-500/10 flex items-center justify-center mb-6">
            <Users size={40} strokeWidth={1.25} className="text-twitter-500" />
          </div>
          <h2 className="text-[1.9375rem] font-black text-text-primary mb-2 tracking-tight">Bạn chưa theo dõi ai</h2>
          <p className="text-text-secondary text-[0.9375rem] max-w-[300px] leading-[1.5625]">
            Khi bạn theo dõi ai đó, bài viết của họ sẽ xuất hiện tại đây.
          </p>
          <button className="mt-6 bg-twitter-500 hover:bg-twitter-600 text-white font-bold rounded-full px-6 py-3 text-[0.9375rem] transition-colors cursor-pointer">
            Tìm người để theo dõi
          </button>
        </div>
      )}
    </div>
  )
}
