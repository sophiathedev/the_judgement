'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import {
  listNotifications,
  markAllNotificationsRead,
  type ApiNotification,
} from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { NotificationCard } from '@/components/notifications/NotificationCard'
import { NotificationsEmpty } from '@/components/notifications/NotificationsEmpty'

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

export default function NotificationsPage() {
  const { user, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const { lastEvent, setUnreadCount } = useNotifications()
  const [items, setItems] = useState<ApiNotification[] | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  // Initial load
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/login')
      return
    }
    listNotifications()
      .then(ns => {
        setItems(ns)
        setHasMore(ns.length >= 30)
      })
      .catch(() => setItems([]))
  }, [user, authLoading, router])

  // Realtime push
  useEffect(() => {
    if (!lastEvent || !items) return
    setItems(prev => {
      if (!prev) return prev
      const idx = prev.findIndex(x => x.id === lastEvent.id)
      if (idx >= 0) {
        const next = [...prev]
        next.splice(idx, 1)
        return [lastEvent, ...next]
      }
      return [lastEvent, ...prev]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastEvent])

  // Infinite scroll
  const loadMore = useCallback(async () => {
    if (!items || loadingMore || !hasMore) return
    const last = items[items.length - 1]
    if (!last) return
    setLoadingMore(true)
    try {
      const more = await listNotifications(last.last_event_at)
      if (more.length === 0) setHasMore(false)
      else setItems(prev => (prev ? [...prev, ...more] : more))
      if (more.length < 30) setHasMore(false)
    } catch {
      setHasMore(false)
    } finally {
      setLoadingMore(false)
    }
  }, [items, loadingMore, hasMore])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      entries => entries[0]?.isIntersecting && loadMore(),
      { rootMargin: '400px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [loadMore])

  function handleRead(id: number) {
    let didMark = false
    setItems(prev => {
      if (!prev) return prev
      return prev.map(x => {
        if (x.id === id && !x.is_read) {
          didMark = true
          return { ...x, is_read: true }
        }
        return x
      })
    })
    if (didMark) setUnreadCount(c => Math.max(0, c - 1))
  }

  async function handleMarkAll() {
    setItems(prev => (prev ? prev.map(x => ({ ...x, is_read: true })) : prev))
    setUnreadCount(0)
    try {
      await markAllNotificationsRead()
    } catch {
      // server sẽ phát lại unread_count nếu lệch
    }
  }

  if (items === null) {
    return (
      <div className="flex flex-col">
        <Header onBack={() => router.back()} onMarkAll={() => {}} disabled />
        <Spinner />
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <Header
        onBack={() => router.back()}
        onMarkAll={handleMarkAll}
        disabled={items.length === 0 || items.every(x => x.is_read)}
      />

      {items.length === 0 ? (
        <NotificationsEmpty />
      ) : (
        <>
          {items.map(n => (
            <NotificationCard key={n.id} notification={n} onRead={handleRead} />
          ))}
          <div ref={sentinelRef} />
          {loadingMore && <Spinner />}
          {!hasMore && items.length > 0 && (
            <div className="py-8 text-center text-text-secondary text-[0.875rem]">
              Đã hết thông báo.
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Header({
  onBack,
  onMarkAll,
  disabled,
}: {
  onBack: () => void
  onMarkAll: () => void
  disabled: boolean
}) {
  return (
    <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
      <div className="flex items-center gap-3 px-2 py-1.5 min-h-[53px]">
        <button
          onClick={onBack}
          aria-label="Quay lại"
          className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <h1 className="text-[1.25rem] font-black text-text-primary flex-1">Thông báo</h1>
        <button
          type="button"
          onClick={onMarkAll}
          disabled={disabled}
          className="px-3 py-1.5 rounded-full text-[0.875rem] font-bold text-twitter-500 hover:bg-twitter-500/10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Đánh dấu đã đọc
        </button>
      </div>
    </div>
  )
}
