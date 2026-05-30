'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import {
  followUser,
  listFollowers,
  listFollowing,
  unfollowUser,
  type ApiFollowListItem,
} from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'

export type FollowListKind = 'followers' | 'following'

interface FollowListDialogProps {
  username: string
  kind: FollowListKind
  onClose: () => void
}

const TITLE: Record<FollowListKind, string> = {
  followers: 'Người theo dõi',
  following: 'Đang theo dõi',
}

export function FollowListDialog({ username, kind, onClose }: FollowListDialogProps) {
  const [items, setItems] = useState<ApiFollowListItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const fetcher = kind === 'followers' ? listFollowers : listFollowing

    fetcher(username)
      .then(data => { if (!cancelled) setItems(data) })
      .catch((err: unknown) => {
        if (!cancelled) {
          const detail = (err && typeof err === 'object' && 'detail' in err)
            ? String((err as { detail: unknown }).detail)
            : 'Không thể tải danh sách.'
          setError(detail)
        }
      })

    return () => { cancelled = true }
  }, [username, kind])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  async function toggleFollow(user: ApiFollowListItem) {
    if (pendingId === user.id || user.is_self) return
    setPendingId(user.id)
    const previous = user.followed_by_me
    setItems(curr => curr?.map(u => u.id === user.id ? { ...u, followed_by_me: !previous } : u) ?? null)
    try {
      if (previous) {
        await unfollowUser(user.username)
      } else {
        await followUser(user.username)
      }
    } catch {
      setItems(curr => curr?.map(u => u.id === user.id ? { ...u, followed_by_me: previous } : u) ?? null)
    } finally {
      setPendingId(null)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={TITLE[kind]}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] max-h-[80vh] flex flex-col rounded-2xl bg-background border border-border shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-6 px-3 py-2 border-b border-border">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer"
          >
            <X size={20} strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h2 className="text-[1.0625rem] font-black text-text-primary leading-tight">
              {TITLE[kind]}
            </h2>
            <p className="text-text-secondary text-[0.8125rem] truncate">@{username}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {error ? (
            <div className="px-6 py-12 text-center">
              <p className="text-text-secondary text-[0.9375rem]">{error}</p>
            </div>
          ) : items === null ? (
            <div className="flex justify-center py-10">
              <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-text-primary text-[0.9375rem] font-bold">
                {kind === 'followers' ? 'Chưa có người theo dõi' : 'Chưa theo dõi ai'}
              </p>
              <p className="text-text-secondary text-[0.8125rem] mt-1">
                {kind === 'followers'
                  ? `@${username} chưa có người theo dõi nào.`
                  : `@${username} chưa theo dõi ai.`}
              </p>
            </div>
          ) : (
            <ul>
              {items.map(u => (
                <li key={u.id}>
                  <div className="flex items-center gap-3 px-4 py-3 hover:bg-surface transition-colors">
                    <Link
                      href={`/users/${encodeURIComponent(u.username)}`}
                      onClick={onClose}
                      className="shrink-0 cursor-pointer"
                    >
                      <Avatar username={u.username} avatarUrl={u.avatar_url} size={40} />
                    </Link>
                    <Link
                      href={`/users/${encodeURIComponent(u.username)}`}
                      onClick={onClose}
                      className="flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="font-bold text-text-primary text-[0.9375rem] truncate hover:underline">
                        {u.username}
                      </div>
                      <div className="text-text-secondary text-[0.875rem] truncate">@{u.username}</div>
                    </Link>
                    {!u.is_self && (
                      <button
                        type="button"
                        onClick={() => toggleFollow(u)}
                        disabled={pendingId === u.id}
                        className={`
                          shrink-0 rounded-full font-bold text-[0.8125rem] px-4 py-1.5
                          transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed
                          ${u.followed_by_me
                            ? 'border border-border text-text-primary hover:bg-surface'
                            : 'bg-text-primary text-background hover:bg-[color-mix(in_srgb,var(--text-primary)_88%,transparent)]'
                          }
                        `}
                      >
                        {u.followed_by_me ? 'Đang theo dõi' : 'Theo dõi'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
