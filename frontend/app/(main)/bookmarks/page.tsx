'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PostCard, type Post } from '@/components/feed/PostCard'
import { listBookmarkedPosts } from '@/lib/api'
import { toPostCard } from '@/lib/post-utils'
import { useAuth } from '@/hooks/useAuth'

export default function BookmarksPage() {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [nextCursor, setNextCursor] = useState<number | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const loadMoreRef = useRef<() => void>(() => {})

  // Initial fetch
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/login')
      return
    }

    let cancelled = false

    listBookmarkedPosts()
      .then(({ posts: apiPosts, next_cursor }) => {
        if (cancelled) return
        setPosts(apiPosts.map(toPostCard))
        setNextCursor(next_cursor)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const apiErr = err as Record<string, unknown>
        const msg =
          (typeof apiErr?.detail === 'string' ? apiErr.detail : null) ??
          'Không thể tải danh sách đã lưu. Vui lòng thử lại.'
        setError(msg)
      })

    return () => {
      cancelled = true
    }
  }, [authLoading, user, router])

  // Lắng nghe event khi user bỏ bookmark từ PostCard — remove khỏi list
  useEffect(() => {
    function onUnbookmarked(e: Event) {
      const id = (e as CustomEvent<number>).detail
      setPosts(prev => (prev ?? []).filter(p => p.id !== id))
    }
    window.addEventListener('post-unbookmarked', onUnbookmarked)
    return () => window.removeEventListener('post-unbookmarked', onUnbookmarked)
  }, [])

  const loadMore = useCallback(async () => {
    if (loadingMore || nextCursor == null || !posts) return
    setLoadingMore(true)
    try {
      const { posts: more, next_cursor } = await listBookmarkedPosts({ before: nextCursor })
      const seen = new Set(posts.map(p => p.id))
      const appended = more.map(toPostCard).filter(p => !seen.has(p.id))
      setPosts([...posts, ...appended])
      setNextCursor(next_cursor)
    } catch {
      // im lặng — user có thể scroll lại để retry
    } finally {
      setLoadingMore(false)
    }
  }, [loadingMore, nextCursor, posts])

  useEffect(() => {
    loadMoreRef.current = loadMore
  }, [loadMore])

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
  }, [posts])

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md px-4 py-3 border-b border-border">
        <h1 className="text-[1.25rem] font-black text-text-primary leading-tight">Đã lưu</h1>
        {posts && (
          <p className="text-text-secondary text-[0.8125rem] mt-0.5">
            @{user?.username}
          </p>
        )}
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <p className="text-text-secondary text-[0.9375rem]">{error}</p>
        </div>
      ) : !posts ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <h2 className="text-[1.5rem] font-black text-text-primary tracking-tight">
            Lưu bài viết để xem sau
          </h2>
          <p className="mt-2 text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
            Bấm vào biểu tượng dấu trang trên bài viết để lưu lại cho riêng bạn.
            Chỉ có bạn nhìn thấy danh sách này.
          </p>
        </div>
      ) : (
        <>
          {posts.map((post, i) => (
            <PostCard key={post.id} post={post} delay={i < 10 ? i * 40 : 0} />
          ))}

          {nextCursor != null ? (
            <div ref={sentinelRef} className="flex justify-center py-8">
              {loadingMore && (
                <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-text-secondary text-[0.875rem]">
              Bạn đã xem hết bài đã lưu.
            </div>
          )}
        </>
      )}
    </div>
  )
}
