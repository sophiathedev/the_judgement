import { Socket, type Channel } from 'phoenix'
import { getStoredTokens } from './auth'
import { API_BASE, type ApiNotification, type ApiMessage, type ApiOtherUser } from './api'

const WS_URL = API_BASE.replace(/^http/, 'ws') + '/socket'

let socket: Socket | null = null

export function getSocket(): Socket | null {
  const { access } = getStoredTokens()
  if (!access) return null

  if (socket?.isConnected()) return socket

  socket = new Socket(WS_URL, { params: { token: access } })
  socket.connect()
  return socket
}

export function joinNotificationsChannel(
  userId: number,
  onNotification: (n: ApiNotification) => void,
  onUnreadCount: (n: number) => void,
): Channel | null {
  const s = getSocket()
  if (!s) return null

  const channel = s.channel(`notifications:${userId}`, {})

  channel.on('notification', (payload: ApiNotification) => onNotification(payload))
  channel.on('unread_count', (payload: { count: number }) => onUnreadCount(payload.count))

  channel
    .join()
    .receive('ok', (payload: { unread_count: number }) => onUnreadCount(payload.unread_count))
    .receive('error', () => {})

  return channel
}

// ─── Messages: per-conversation channel ──────────────────────────────────────

export interface ConversationJoinPayload {
  conversation: { id: number; other_user: ApiOtherUser | null }
}

export interface TypingPayload {
  user_id: number
  username: string
}

export function joinConversationChannel(
  conversationId: number,
  handlers: {
    onJoin?: (p: ConversationJoinPayload) => void
    onNewMessage: (m: ApiMessage) => void
    onTyping?: (p: TypingPayload) => void
    onError?: (reason: string) => void
  },
): Channel | null {
  const s = getSocket()
  if (!s) return null

  const channel = s.channel(`conversation:${conversationId}`, {})

  channel.on('new_message', (m: ApiMessage) => handlers.onNewMessage(m))
  if (handlers.onTyping) channel.on('typing', handlers.onTyping)

  channel
    .join()
    .receive('ok', (payload: ConversationJoinPayload) => handlers.onJoin?.(payload))
    .receive('error', err => handlers.onError?.(typeof err === 'string' ? err : err?.reason ?? 'error'))

  return channel
}

export function sendMessageOverChannel(
  channel: Channel,
  body: string,
  mediaIds: number[] = [],
): Promise<ApiMessage> {
  return new Promise((resolve, reject) => {
    channel
      .push('send', { body, media_ids: mediaIds }, 15_000)
      .receive('ok', (msg: ApiMessage) => resolve(msg))
      .receive('error', err => reject(err))
      .receive('timeout', () => reject(new Error('timeout')))
  })
}

export function pushTyping(channel: Channel) {
  channel.push('typing', {})
}

export function pushRead(channel: Channel) {
  channel.push('read', {})
}

// ─── Inbox channel: cập nhật danh sách chat realtime ─────────────────────────

export interface InboxUpdate {
  conversation_id: number
  other_user_id: number
  last_message_id: number | null
  last_message_at: string | null
  last_message_preview: string | null
  unread_count: number
}

export function joinInboxChannel(
  userId: number,
  handlers: {
    onJoin?: (p: { unread_total: number }) => void
    onConversationUpdated: (u: InboxUpdate) => void
    onUnreadTotal?: (count: number) => void
  },
): Channel | null {
  const s = getSocket()
  if (!s) return null

  const channel = s.channel(`inbox:${userId}`, {})

  channel.on('conversation_updated', (u: InboxUpdate) => handlers.onConversationUpdated(u))
  channel.on('unread_total', (p: { count: number }) => handlers.onUnreadTotal?.(p.count))

  channel
    .join()
    .receive('ok', (payload: { unread_total: number }) => handlers.onJoin?.(payload))
    .receive('error', () => {})

  return channel
}

export function disconnectSocket() {
  socket?.disconnect()
  socket = null
}
