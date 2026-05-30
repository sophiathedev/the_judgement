'use client'

import { useEffect, useState } from 'react'
import { followUser, unfollowUser } from '@/lib/api'

interface FollowButtonProps {
  username: string
  initialFollowing: boolean
  onChange?: (next: { following: boolean; followersCount: number }) => void
}

export function FollowButton({ username, initialFollowing, onChange }: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pending, setPending] = useState(false)

  // Đồng bộ khi prop đổi (vd: chuyển sang profile khác)
  useEffect(() => {
    setFollowing(initialFollowing)
  }, [initialFollowing, username])

  async function handleFollow() {
    if (pending) return
    setPending(true)
    try {
      const res = await followUser(username)
      setFollowing(true)
      onChange?.({ following: true, followersCount: res.followers_count })
    } catch {
      // Server có thể đã có row (race) — refresh sẽ đồng bộ lại
    } finally {
      setPending(false)
    }
  }

  function handleClick() {
    if (pending) return
    if (following) {
      setConfirmOpen(true)
    } else {
      handleFollow()
    }
  }

  async function confirmUnfollow() {
    if (pending) return
    setPending(true)
    try {
      const res = await unfollowUser(username)
      setFollowing(false)
      setConfirmOpen(false)
      onChange?.({ following: false, followersCount: res.followers_count })
    } catch {
      setConfirmOpen(false)
    } finally {
      setPending(false)
    }
  }

  const label = following ? 'Đang theo dõi' : 'Theo dõi'

  const classes = following
    ? 'border border-border text-text-primary bg-transparent hover:bg-surface'
    : 'bg-text-primary text-background border border-transparent hover:bg-[color-mix(in_srgb,var(--text-primary)_90%,transparent)]'

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className={`px-4 h-9 rounded-full text-[0.9375rem] font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${classes}`}
      >
        {label}
      </button>

      {confirmOpen && (
        <ConfirmUnfollowDialog
          username={username}
          pending={pending}
          onCancel={() => !pending && setConfirmOpen(false)}
          onConfirm={confirmUnfollow}
        />
      )}
    </>
  )
}

interface ConfirmDialogProps {
  username: string
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}

function ConfirmUnfollowDialog({
  username,
  pending,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel, pending])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] px-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl bg-background border border-border px-8 py-7 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-[1.3125rem] font-black text-text-primary leading-[1.3] break-words">
          Bỏ theo dõi <span className="whitespace-nowrap">@{username}</span>?
        </h2>
        <p className="mt-3 text-text-secondary text-[0.9375rem] leading-[1.45]">
          Bài viết của họ sẽ không xuất hiện trong dòng thời gian của bạn nữa. Bạn vẫn có thể xem hồ sơ này.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="h-[44px] rounded-full bg-text-primary text-background font-bold text-[0.9375rem] hover:bg-[color-mix(in_srgb,var(--text-primary)_88%,transparent)] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {pending ? 'Đang xử lý...' : 'Bỏ theo dõi'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="h-[44px] rounded-full border border-border text-text-primary font-bold text-[0.9375rem] hover:bg-surface transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            Huỷ
          </button>
        </div>
      </div>
    </div>
  )
}
