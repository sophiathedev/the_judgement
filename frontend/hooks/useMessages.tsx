'use client'

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import type { Channel } from 'phoenix'
import { useAuth } from './useAuth'
import { joinInboxChannel, type InboxUpdate } from '@/lib/socket'

interface MessagesContextValue {
  unreadCount: number
  lastUpdate: InboxUpdate | null
  setUnreadCount: Dispatch<SetStateAction<number>>
}

const MessagesContext = createContext<MessagesContextValue>({
  unreadCount: 0,
  lastUpdate: null,
  setUnreadCount: () => {},
})

export function MessagesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [unreadCount, setUnreadCount] = useState(0)
  const [lastUpdate, setLastUpdate] = useState<InboxUpdate | null>(null)
  const channelRef = useRef<Channel | null>(null)

  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      setLastUpdate(null)
      return
    }

    const ch = joinInboxChannel(user.id, {
      onJoin: ({ unread_total }) => setUnreadCount(unread_total),
      onConversationUpdated: u => setLastUpdate(u),
      onUnreadTotal: count => setUnreadCount(count),
    })
    channelRef.current = ch

    return () => {
      ch?.leave()
      channelRef.current = null
    }
  }, [user])

  return (
    <MessagesContext.Provider value={{ unreadCount, lastUpdate, setUnreadCount }}>
      {children}
    </MessagesContext.Provider>
  )
}

export function useMessages(): MessagesContextValue {
  return useContext(MessagesContext)
}
