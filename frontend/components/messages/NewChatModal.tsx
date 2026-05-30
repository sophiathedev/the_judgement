'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Search } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { searchUsers, startConversation, type ApiSearchUser } from '@/lib/api'

interface Props {
  onClose: () => void
}

export function NewChatModal({ onClose }: Props) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<ApiSearchUser[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  useEffect(() => {
    const trimmed = q.trim()
    if (trimmed.length === 0) {
      setResults([])
      return
    }
    let cancelled = false
    const t = setTimeout(() => {
      setLoading(true)
      searchUsers(trimmed, 15)
        .then(users => {
          if (!cancelled) setResults(users)
        })
        .catch(() => {
          if (!cancelled) setResults([])
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, 200)

    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q])

  async function handlePick(username: string) {
    try {
      const conv = await startConversation(username)
      onClose()
      router.push(`/messages/${conv.id}`)
    } catch {
      setError('Không thể bắt đầu cuộc trò chuyện. Thử lại nhé.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-start justify-center pt-[5vh] px-4"
      onClick={onClose}
    >
      <div
        className="bg-background rounded-2xl w-full max-w-[500px] shadow-xl flex flex-col max-h-[80vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 pt-3 pb-2">
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 -ml-2 rounded-full hover:bg-surface text-text-primary transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
          <h2 className="text-[1.125rem] font-bold text-text-primary flex-1">
            Tin nhắn mới
          </h2>
        </div>

        <div className="px-4 pb-3 border-b border-border">
          <div className="flex items-center gap-2 bg-surface rounded-full px-3 py-2">
            <Search size={18} className="text-text-secondary" />
            <input
              ref={inputRef}
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Tìm người để nhắn tin"
              className="flex-1 bg-transparent outline-none text-text-primary placeholder:text-text-secondary text-[0.9375rem]"
            />
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {q.trim() === '' ? (
            <p className="text-center text-text-secondary text-sm py-10 px-4">
              Tìm bằng tên người dùng để bắt đầu trò chuyện.
            </p>
          ) : loading && results.length === 0 ? (
            <p className="text-center text-text-secondary text-sm py-6">Đang tìm…</p>
          ) : results.length === 0 ? (
            <p className="text-center text-text-secondary text-sm py-6">
              Không tìm thấy ai khớp với “{q}”.
            </p>
          ) : (
            results.map(u => (
              <button
                key={u.id}
                onClick={() => handlePick(u.username)}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface transition-colors cursor-pointer text-left"
              >
                <Avatar username={u.username} avatarUrl={u.avatar_url} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-text-primary text-sm truncate">
                    {u.username}
                  </div>
                  <div className="text-text-secondary text-sm truncate">@{u.username}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
