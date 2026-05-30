'use client'

import { useState, useRef } from 'react'
import { Heart, MessageCircle, Trash2 } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { likeComment, unlikeComment, deleteComment } from '@/lib/api'
import { renderHashtagContent } from '@/lib/render-content'
import { Avatar } from '@/components/common/Avatar'
import type { CommentCard as CommentCardType } from '@/lib/post-utils'

interface Props {
  comment: CommentCardType
  isReply?: boolean
  onReply?: (commentId: number) => void
  onDeleted?: (commentId: number, totalRemoved: number) => void
  currentUserId?: number
  renderReplies?: (replies: CommentCardType[]) => React.ReactNode
}

export function CommentCard({
  comment,
  isReply = false,
  onReply,
  onDeleted,
  currentUserId,
  renderReplies,
}: Props) {
  const { user } = useAuth()
  const [liked,      setLiked]      = useState(comment.likedByMe)
  const [likesCount, setLikesCount] = useState(comment.likes)
  const [deleting,   setDeleting]   = useState(false)
  const pendingRef = useRef(false)

  const isOwner = currentUserId === comment.userId

  async function handleToggleLike() {
    if (!user || pendingRef.current) return

    const nextLiked = !liked
    setLiked(nextLiked)
    setLikesCount(c => Math.max(0, c + (nextLiked ? 1 : -1)))
    pendingRef.current = true

    try {
      const res = nextLiked ? await likeComment(comment.id) : await unlikeComment(comment.id)
      setLiked(res.liked)
      setLikesCount(res.likes_count)
    } catch {
      setLiked(liked)
      setLikesCount(c => Math.max(0, c + (nextLiked ? -1 : 1)))
    } finally {
      pendingRef.current = false
    }
  }

  async function handleDelete() {
    if (deleting) return
    if (!confirm('Xoá bình luận này?')) return

    setDeleting(true)
    try {
      await deleteComment(comment.id)
      const total = 1 + (comment.replies?.length ?? 0)
      onDeleted?.(comment.id, total)
    } catch {
      setDeleting(false)
    }
  }

  const avatarPx = isReply ? 32 : 36

  return (
    <article
      className={`px-4 py-3 ${isReply ? '' : 'border-b border-border'}`}
      style={{ animation: 'post-in 0.22s ease both' }}
    >
      <div className="flex gap-3">
        <Avatar
          username={comment.username}
          avatarUrl={comment.avatarUrl}
          size={avatarPx}
          gradient={comment.avatarColor}
          className="mt-0.5"
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 flex-wrap leading-tight mb-0.5">
            <span className="font-bold text-text-primary text-[0.875rem] hover:underline cursor-pointer">
              {comment.name}
            </span>
            <span className="text-text-secondary text-[0.875rem]">@{comment.username}</span>
            <span className="text-text-secondary select-none">·</span>
            <span className="text-text-secondary text-[0.875rem] whitespace-nowrap">{comment.time}</span>
          </div>

          <p className="text-text-primary text-[0.9375rem] leading-[1.4] whitespace-pre-wrap break-words">
            {renderHashtagContent(comment.content)}
          </p>

          <div className="flex items-center gap-5 mt-2">
            <button
              onClick={handleToggleLike}
              disabled={!user}
              className={`
                flex items-center gap-1 px-2 py-1 -mx-2 rounded-full
                transition-colors cursor-pointer select-none
                disabled:cursor-not-allowed
                ${liked ? 'text-pink-500' : 'text-text-secondary'}
                hover:text-pink-500 hover:bg-pink-500/10
              `}
            >
              <Heart size={15} strokeWidth={1.75} fill={liked ? 'currentColor' : 'none'} />
              <span className="text-[12px] leading-none tabular-nums">{likesCount}</span>
            </button>

            {!isReply && onReply && (
              <button
                onClick={() => onReply(comment.id)}
                disabled={!user}
                className="flex items-center gap-1 px-2 py-1 -mx-2 rounded-full text-text-secondary hover:text-twitter-500 hover:bg-twitter-500/10 transition-colors cursor-pointer select-none disabled:cursor-not-allowed"
              >
                <MessageCircle size={15} strokeWidth={1.75} />
                <span className="text-[12px] leading-none">Trả lời</span>
              </button>
            )}

            {isOwner && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1 px-2 py-1 -mx-2 rounded-full text-text-secondary hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer select-none ml-auto disabled:cursor-not-allowed"
              >
                <Trash2 size={14} strokeWidth={1.75} />
                <span className="text-[12px] leading-none">{deleting ? 'Đang xoá...' : 'Xoá'}</span>
              </button>
            )}
          </div>

          {/* Replies (chỉ top-level mới render) */}
          {!isReply && comment.replies && comment.replies.length > 0 && renderReplies && (
            <div className="mt-2 pl-2 border-l-2 border-border/40">
              {renderReplies(comment.replies)}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
