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
import { usePathname } from 'next/navigation'
import { toast } from 'sonner'
import type { Channel } from 'phoenix'
import { useAuth } from './useAuth'
import { joinNotificationsChannel, disconnectSocket } from '@/lib/socket'
import type { ApiNotification } from '@/lib/api'
import { NotificationToastBody } from '@/components/notifications/NotificationToastBody'

interface NotificationsContextValue {
  unreadCount: number
  lastEvent: ApiNotification | null
  setUnreadCount: Dispatch<SetStateAction<number>>
}

const NotificationsContext = createContext<NotificationsContextValue>({
  unreadCount: 0,
  lastEvent: null,
  setUnreadCount: () => {},
})

const DEDUPE_WINDOW_MS = 1500

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname

  const [unreadCount, setUnreadCount] = useState(0)
  const [lastEvent, setLastEvent] = useState<ApiNotification | null>(null)
  const channelRef = useRef<Channel | null>(null)
  const seenRef = useRef<Map<number, number>>(new Map())

  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      setLastEvent(null)
      seenRef.current.clear()
      disconnectSocket()
      return
    }

    function handleNotification(n: ApiNotification) {
      const now = Date.now()
      const last = seenRef.current.get(n.id)
      if (last !== undefined && now - last < DEDUPE_WINDOW_MS) return
      seenRef.current.set(n.id, now)

      // Cap map size — drop oldest entries.
      if (seenRef.current.size > 100) {
        const first = seenRef.current.keys().next().value
        if (first !== undefined) seenRef.current.delete(first)
      }

      setLastEvent(n)

      if (pathnameRef.current !== '/notifications') {
        toast.custom(
          t => (
            <NotificationToastBody notification={n} onClose={() => toast.dismiss(t)} />
          ),
          { duration: 5000 },
        )
      }
    }

    const ch = joinNotificationsChannel(user.id, handleNotification, setUnreadCount)
    channelRef.current = ch

    return () => {
      ch?.leave()
      channelRef.current = null
    }
  }, [user])

  return (
    <NotificationsContext.Provider value={{ unreadCount, lastEvent, setUnreadCount }}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications(): NotificationsContextValue {
  return useContext(NotificationsContext)
}
