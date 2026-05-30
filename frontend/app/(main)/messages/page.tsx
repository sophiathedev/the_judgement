'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Mail, PenSquare } from 'lucide-react'
import { listConversations, type ApiConversation } from '@/lib/api'
import type { InboxUpdate } from '@/lib/socket'
import { useAuth } from '@/hooks/useAuth'
import { useMessages } from '@/hooks/useMessages'
import { ConversationListItem } from '@/components/messages/ConversationListItem'
import { MessagesEmpty } from '@/components/messages/MessagesEmpty'
import { NewChatModal } from '@/components/messages/NewChatModal'

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

function applyUpdate(prev: ApiConversation[], u: InboxUpdate): ApiConversation[] {
  const idx = prev.findIndex(c => c.id === u.conversation_id)

  if (idx === -1) {
    // Conversation mới — chưa biết thông tin user kia, sẽ refetch ở trên
    return prev
  }

  const updated: ApiConversation = {
    ...prev[idx],
    last_message_at: u.last_message_at,
    last_message_preview: u.last_message_preview,
    unread_count: u.unread_count,
  }
  const next = prev.filter((_, i) => i !== idx)
  next.unshift(updated)
  return next
}

export default function MessagesPage() {
  const { user, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const { lastUpdate } = useMessages()
  const [items, setItems] = useState<ApiConversation[] | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const itemsRef = useRef<ApiConversation[] | null>(null)
  itemsRef.current = items

  // Initial load
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/login')
      return
    }
    listConversations()
      .then(setItems)
      .catch(() => setItems([]))
  }, [user, authLoading, router])

  // Realtime inbox updates — qua MessagesProvider
  useEffect(() => {
    if (!lastUpdate) return
    const has = itemsRef.current?.some(c => c.id === lastUpdate.conversation_id)
    if (!has) {
      // Hội thoại mới — refetch để có other_user
      listConversations()
        .then(setItems)
        .catch(() => {})
      return
    }
    setItems(prev => (prev ? applyUpdate(prev, lastUpdate) : prev))
  }, [lastUpdate])

  const handleStart = useCallback(() => setNewOpen(true), [])

  if (items === null) {
    return (
      <div className="flex flex-col">
        <Header onBack={() => router.back()} onNew={handleStart} />
        <Spinner />
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <Header onBack={() => router.back()} onNew={handleStart} />

      {items.length === 0 ? (
        <MessagesEmpty onStart={handleStart} />
      ) : (
        items.map(c => <ConversationListItem key={c.id} conversation={c} />)
      )}

      {newOpen && <NewChatModal onClose={() => setNewOpen(false)} />}
    </div>
  )
}

function Header({ onBack, onNew }: { onBack: () => void; onNew: () => void }) {
  return (
    <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
      <div className="flex items-center gap-3 px-2 py-1.5 min-h-[53px]">
        <button
          onClick={onBack}
          aria-label="Quay lại"
          className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer shrink-0 md:hidden"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <div className="px-2 md:px-3 flex items-center gap-2 flex-1">
          <Mail size={20} className="text-text-primary md:hidden" />
          <h1 className="text-[1.25rem] font-black text-text-primary">Tin nhắn</h1>
        </div>
        <button
          type="button"
          onClick={onNew}
          aria-label="Tin nhắn mới"
          className="p-2 mr-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer"
        >
          <PenSquare size={20} />
        </button>
      </div>
    </div>
  )
}
