'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import {
  getConversation,
  listMessages,
  type ApiConversation,
  type ApiMessage,
} from '@/lib/api'
import type { Channel } from 'phoenix'
import {
  joinConversationChannel,
  sendMessageOverChannel,
  pushRead,
  pushTyping,
} from '@/lib/socket'
import { useAuth } from '@/hooks/useAuth'
import { MessageBubble } from '@/components/messages/MessageBubble'
import { MessageComposer } from '@/components/messages/MessageComposer'
import { formatDayDivider } from '@/components/messages/formatTime'

function Spinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="w-5 h-5 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

interface DayGroup {
  key: string
  label: string
  messages: ApiMessage[]
}

function groupByDay(msgs: ApiMessage[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const m of msgs) {
    const d = new Date(m.inserted_at)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.messages.push(m)
    } else {
      groups.push({ key, label: formatDayDivider(m.inserted_at), messages: [m] })
    }
  }
  return groups
}

const TYPING_VISIBLE_MS = 2500

export default function ChatPage() {
  const { user, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const conversationId = Number(params.id)

  const [conv, setConv] = useState<ApiConversation | null>(null)
  const [messages, setMessages] = useState<ApiMessage[] | null>(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [typingFrom, setTypingFrom] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const channelRef = useRef<Channel | null>(null)
  const seenIdsRef = useRef<Set<number>>(new Set())
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const topSentinelRef = useRef<HTMLDivElement | null>(null)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTypingSentRef = useRef(0)

  const stickToBottomRef = useRef(true)

  // Auth guard
  useEffect(() => {
    if (authLoading) return
    if (!user) router.replace('/login')
  }, [user, authLoading, router])

  // Initial load: conversation meta + first page of messages
  useEffect(() => {
    if (!user) return
    if (!Number.isFinite(conversationId)) {
      setError('not_found')
      return
    }

    let cancelled = false

    Promise.all([getConversation(conversationId), listMessages(conversationId)])
      .then(([c, msgs]) => {
        if (cancelled) return
        setConv(c)
        seenIdsRef.current = new Set(msgs.map(m => m.id))
        setMessages(msgs)
        setHasMore(msgs.length >= 30)
        requestAnimationFrame(() => scrollToBottom('auto'))
      })
      .catch(e => {
        if (cancelled) return
        if (e?.errors?.detail || e?.detail) setError('forbidden')
        else setError('unknown')
      })

    return () => {
      cancelled = true
    }
  }, [user, conversationId])

  // Join socket channel
  useEffect(() => {
    if (!user || !Number.isFinite(conversationId)) return

    const ch = joinConversationChannel(conversationId, {
      onNewMessage: m => {
        if (seenIdsRef.current.has(m.id)) return
        seenIdsRef.current.add(m.id)
        setMessages(prev => (prev ? [...prev, m] : [m]))

        // Server-side mark read khi đang mở (server sẽ broadcast inbox update)
        if (m.sender_id !== user.id && channelRef.current) {
          pushRead(channelRef.current)
        }
      },
      onTyping: p => {
        if (p.user_id === user.id) return
        setTypingFrom(p.username)
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
        typingTimerRef.current = setTimeout(() => setTypingFrom(null), TYPING_VISIBLE_MS)
      },
      onError: reason => setError(reason),
    })

    channelRef.current = ch

    return () => {
      ch?.leave()
      channelRef.current = null
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    }
  }, [user, conversationId])

  // Auto-scroll on new messages
  useEffect(() => {
    if (!messages) return
    if (stickToBottomRef.current) scrollToBottom('smooth')
  }, [messages])

  function scrollToBottom(behavior: ScrollBehavior) {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
  }

  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    stickToBottomRef.current = distanceFromBottom < 80
  }

  // Infinite scroll up — load older
  const loadOlder = useCallback(async () => {
    if (!messages || messages.length === 0 || loadingOlder || !hasMore) return
    const oldest = messages[0]
    const el = scrollRef.current
    const prevHeight = el?.scrollHeight ?? 0
    const prevTop = el?.scrollTop ?? 0

    setLoadingOlder(true)
    try {
      const older = await listMessages(conversationId, oldest.id)
      if (older.length === 0) {
        setHasMore(false)
      } else {
        for (const m of older) seenIdsRef.current.add(m.id)
        setMessages(prev => (prev ? [...older, ...prev] : older))
        // Maintain visual position
        requestAnimationFrame(() => {
          if (el) {
            const newHeight = el.scrollHeight
            el.scrollTop = prevTop + (newHeight - prevHeight)
          }
        })
        if (older.length < 30) setHasMore(false)
      }
    } catch {
      setHasMore(false)
    } finally {
      setLoadingOlder(false)
    }
  }, [messages, loadingOlder, hasMore, conversationId])

  useEffect(() => {
    const el = topSentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      entries => entries[0]?.isIntersecting && loadOlder(),
      { rootMargin: '300px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [loadOlder])

  // Send via socket
  const handleSend = useCallback(
    async (body: string, mediaIds: number[]) => {
      const ch = channelRef.current
      if (!ch) return
      stickToBottomRef.current = true
      const msg = await sendMessageOverChannel(ch, body, mediaIds)
      // Server cũng broadcast về channel; ta dedupe bằng seenIdsRef trong onNewMessage
      if (!seenIdsRef.current.has(msg.id)) {
        seenIdsRef.current.add(msg.id)
        setMessages(prev => (prev ? [...prev, msg] : [msg]))
      }
    },
    [],
  )

  const handleTyping = useCallback(() => {
    const ch = channelRef.current
    if (!ch) return
    const now = Date.now()
    if (now - lastTypingSentRef.current < 1500) return
    lastTypingSentRef.current = now
    pushTyping(ch)
  }, [])

  if (error === 'not_found' || error === 'forbidden') {
    return (
      <div className="flex flex-col">
        <BackHeader onBack={() => router.push('/messages')} title="Tin nhắn" />
        <p className="text-center text-text-secondary text-sm py-16">
          Không tìm thấy cuộc trò chuyện.
        </p>
      </div>
    )
  }

  if (!conv || messages === null) {
    return (
      <div className="flex flex-col">
        <BackHeader onBack={() => router.push('/messages')} title="Đang tải…" />
        <Spinner />
      </div>
    )
  }

  const other = conv.other_user
  const groups = groupByDay(messages)

  return (
    <div className="flex flex-col h-[100dvh] md:h-screen">
      <ChatHeader
        onBack={() => router.push('/messages')}
        other={other}
      />

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto py-3 flex flex-col gap-2"
      >
        <div ref={topSentinelRef} />
        {loadingOlder && <Spinner />}
        {!hasMore && messages.length > 0 && (
          <div className="text-center text-text-secondary text-xs py-2">
            Đầu cuộc trò chuyện
          </div>
        )}

        {messages.length === 0 ? (
          <div className="text-center text-text-secondary text-sm py-8 px-4">
            Hãy gửi tin nhắn đầu tiên!
          </div>
        ) : (
          groups.map(g => (
            <div key={g.key} className="flex flex-col gap-1.5">
              <div className="text-center text-text-secondary text-xs py-1.5">
                {g.label}
              </div>
              {g.messages.map((m, i) => {
                const next = g.messages[i + 1]
                const showTime =
                  !next ||
                  next.sender_id !== m.sender_id ||
                  new Date(next.inserted_at).getTime() -
                    new Date(m.inserted_at).getTime() >
                    5 * 60 * 1000
                return (
                  <MessageBubble
                    key={m.id}
                    message={m}
                    isMine={m.sender_id === user!.id}
                    showTime={showTime}
                  />
                )
              })}
            </div>
          ))
        )}

        {typingFrom && (
          <div className="px-4 text-text-secondary text-xs italic">
            {typingFrom} đang nhập…
          </div>
        )}
      </div>

      <MessageComposer onSend={handleSend} onTyping={handleTyping} />
    </div>
  )
}

function ChatHeader({
  onBack,
  other,
}: {
  onBack: () => void
  other: ApiConversation['other_user']
}) {
  return (
    <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
      <div className="flex items-center gap-2 px-2 py-1.5 min-h-[53px]">
        <button
          onClick={onBack}
          aria-label="Quay lại"
          className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        {other ? (
          <Link
            href={`/users/${encodeURIComponent(other.username)}`}
            className="flex items-center gap-2.5 px-1 py-1 rounded-lg hover:bg-surface transition-colors cursor-pointer min-w-0"
          >
            <Avatar username={other.username} avatarUrl={other.avatar_url} size={36} />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-text-primary text-[0.9375rem] truncate leading-tight">
                {other.username}
              </span>
              <span className="text-text-secondary text-[0.8125rem] truncate leading-tight">
                @{other.username}
              </span>
            </div>
          </Link>
        ) : (
          <span className="text-text-secondary">Người dùng đã xoá</span>
        )}
      </div>
    </div>
  )
}

function BackHeader({ onBack, title }: { onBack: () => void; title: string }) {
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
        <h1 className="text-[1.25rem] font-black text-text-primary flex-1">{title}</h1>
      </div>
    </div>
  )
}
