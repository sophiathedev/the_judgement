'use client'

import Link from 'next/link'
import { useState } from 'react'
import { followUser, unfollowUser, type ApiSearchUser } from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'
import { useAuth } from '@/hooks/useAuth'

interface Props {
  user: ApiSearchUser
}

export function UserResultCard({ user: initial }: Props) {
  const { user: me } = useAuth()
  const [user, setUser] = useState(initial)
  const [pending, setPending] = useState(false)

  const isSelf = me?.id === user.id

  async function toggleFollow(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (pending || !me || isSelf) return
    setPending(true)
    const wasFollowing = user.followed_by_me
    setUser(u => ({
      ...u,
      followed_by_me: !wasFollowing,
      followers_count: u.followers_count + (wasFollowing ? -1 : 1),
    }))
    try {
      if (wasFollowing) await unfollowUser(user.username)
      else await followUser(user.username)
    } catch {
      setUser(u => ({
        ...u,
        followed_by_me: wasFollowing,
        followers_count: u.followers_count + (wasFollowing ? 1 : -1),
      }))
    } finally {
      setPending(false)
    }
  }

  return (
    <Link
      href={`/users/${encodeURIComponent(user.username)}`}
      className="flex items-center gap-3 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors cursor-pointer"
    >
      <Avatar username={user.username} avatarUrl={user.avatar_url} size={48} />
      <div className="flex-1 min-w-0">
        <div className="font-bold text-text-primary text-[0.9375rem] truncate hover:underline">
          {user.username}
        </div>
        <div className="text-text-secondary text-[0.9375rem] truncate">
          @{user.username}
        </div>
        <div className="text-text-secondary text-[0.8125rem] truncate mt-0.5">
          <span className="font-bold text-text-primary">
            {user.followers_count.toLocaleString('vi-VN')}
          </span>{' '}
          Người theo dõi ·{' '}
          <span className="font-bold text-text-primary">
            {user.following_count.toLocaleString('vi-VN')}
          </span>{' '}
          Đang theo dõi
        </div>
      </div>
      {me && !isSelf && (
        <button
          type="button"
          onClick={toggleFollow}
          disabled={pending}
          className={`
            shrink-0 rounded-full font-bold text-[0.875rem] px-4 py-1.5
            transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed
            ${
              user.followed_by_me
                ? 'border border-border text-text-primary hover:bg-red-500/10 hover:border-red-500/40 hover:text-red-500'
                : 'bg-text-primary text-background hover:bg-[color-mix(in_srgb,var(--text-primary)_88%,transparent)]'
            }
          `}
        >
          {user.followed_by_me ? 'Đang theo dõi' : 'Theo dõi'}
        </button>
      )}
    </Link>
  )
}
