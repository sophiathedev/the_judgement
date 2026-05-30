'use client'

import { useState, useEffect } from 'react'
import { listComments, type ApiComment } from '@/lib/api'
import { toCommentCard, type CommentCard as CommentCardType } from '@/lib/post-utils'
import { useAuth } from '@/hooks/useAuth'
import { CommentComposer } from './CommentComposer'
import { CommentCard } from './CommentCard'

interface Props {
  postId: number
  onCountChange?: (delta: number) => void
}

export function CommentSection({ postId, onCountChange }: Props) {
  const { user } = useAuth()
  const [comments, setComments]       = useState<CommentCardType[] | null>(null)
  const [replyOpenFor, setReplyOpenFor] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    listComments(postId)
      .then(data => {
        if (!cancelled) setComments(data.map(toCommentCard))
      })
      .catch(() => {
        if (!cancelled) setComments([])
      })
    return () => { cancelled = true }
  }, [postId])

  function handleNewTopLevel(apiComment: ApiComment) {
    const card = toCommentCard(apiComment)
    setComments(prev => (prev ? [...prev, card] : [card]))
    onCountChange?.(1)
  }

  function handleNewReply(parentId: number, apiComment: ApiComment) {
    const card = toCommentCard(apiComment)
    setComments(prev =>
      prev?.map(c =>
        c.id === parentId ? { ...c, replies: [...c.replies, card] } : c,
      ) ?? prev,
    )
    setReplyOpenFor(null)
    onCountChange?.(1)
  }

  function handleDeleted(commentId: number, totalRemoved: number) {
    setComments(prev => {
      if (!prev) return prev
      // Có thể là top-level (xoá kèm replies) hoặc reply (chỉ 1 row)
      const filteredTop = prev.filter(c => c.id !== commentId)
      if (filteredTop.length !== prev.length) {
        return filteredTop
      }
      return prev.map(c => ({
        ...c,
        replies: c.replies.filter(r => r.id !== commentId),
      }))
    })
    onCountChange?.(-totalRemoved)
  }

  return (
    <div onClick={e => e.stopPropagation()}>
      <CommentComposer postId={postId} onSubmitted={handleNewTopLevel} />

      {comments === null ? (
        <div className="flex justify-center py-8">
          <div className="w-5 h-5 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : comments.length === 0 ? (
        <div className="px-4 py-8 text-center text-text-secondary text-[0.9375rem]">
          Chưa có bình luận nào.
        </div>
      ) : (
        comments.map(c => (
          <div key={c.id}>
            <CommentCard
              comment={c}
              onReply={id => setReplyOpenFor(prev => (prev === id ? null : id))}
              onDeleted={handleDeleted}
              currentUserId={user?.id}
              renderReplies={replies =>
                replies.map(r => (
                  <CommentCard
                    key={r.id}
                    comment={r}
                    isReply
                    onDeleted={handleDeleted}
                    currentUserId={user?.id}
                  />
                ))
              }
            />

            {replyOpenFor === c.id && (
              <div className="pl-12 -mt-1">
                <CommentComposer
                  postId={postId}
                  parentId={c.id}
                  autoFocus
                  onSubmitted={apiComment => handleNewReply(c.id, apiComment)}
                  onCancel={() => setReplyOpenFor(null)}
                />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  )
}
