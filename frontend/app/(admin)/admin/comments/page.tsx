'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Trash2, RotateCcw, ExternalLink } from 'lucide-react'
import {
  listAdminComments,
  deleteAdminComment,
  restoreAdminComment,
  type AdminComment,
  type AdminCommentListParams,
} from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'

type Status = NonNullable<AdminCommentListParams['status']>

export default function AdminCommentsPage() {
  const [filter, setFilter] = useState<AdminCommentListParams>({ status: 'all', limit: 30 })
  const [comments, setComments] = useState<AdminComment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<AdminComment | null>(null)
  const [actionId, setActionId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listAdminComments(filter)
      setComments(data)
    } catch {
      setError('Không tải được danh sách bình luận.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  function updateComment(c: AdminComment) {
    setComments(prev => prev.map(x => (x.id === c.id ? c : x)))
  }

  async function handleRestore(c: AdminComment) {
    setActionId(c.id)
    try {
      const updated = await restoreAdminComment(c.id)
      updateComment(updated)
    } catch {
      setError('Không thể khôi phục bình luận.')
    } finally {
      setActionId(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6">
      <header className="mb-5">
        <h1 className="text-[1.5rem] font-bold">Bình luận</h1>
        <p className="text-text-secondary text-sm mt-1">
          Xoá bình luận vi phạm. Có thể khôi phục nếu xoá nhầm.
        </p>
      </header>

      <div className="flex gap-1 bg-surface border border-border rounded-full p-1 w-fit">
        {(['all', 'active', 'deleted'] as Status[]).map(s => (
          <button
            key={s}
            onClick={() => setFilter({ ...filter, status: s })}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              filter.status === s
                ? 'bg-twitter-500 text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {s === 'all' ? 'Tất cả' : s === 'active' ? 'Hoạt động' : 'Đã xoá'}
          </button>
        ))}
      </div>

      {error && (
        <div className="my-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {loading && comments.length === 0 ? (
          <Empty text="Đang tải…" />
        ) : comments.length === 0 ? (
          <Empty text="Không có bình luận nào." />
        ) : (
          comments.map(c => (
            <CommentCard
              key={c.id}
              comment={c}
              working={actionId === c.id}
              onDelete={() => setModal(c)}
              onRestore={() => handleRestore(c)}
            />
          ))
        )}
      </div>

      {modal && (
        <DeleteModal
          comment={modal}
          onClose={() => setModal(null)}
          onDone={updated => {
            updateComment(updated)
            setModal(null)
          }}
        />
      )}
    </div>
  )
}

function CommentCard({
  comment,
  working,
  onDelete,
  onRestore,
}: {
  comment: AdminComment
  working: boolean
  onDelete: () => void
  onRestore: () => void
}) {
  const deleted = !!comment.deleted_at

  return (
    <article
      className={`border rounded-xl p-4 transition-colors ${
        deleted ? 'border-red-500/30 bg-red-500/[0.03]' : 'border-border bg-surface'
      }`}
    >
      <div className="flex items-start gap-3">
        {comment.user && (
          <Avatar
            username={comment.user.username}
            avatarUrl={comment.user.avatar_url}
            size={36}
          />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm flex-wrap">
            <span className="font-semibold">@{comment.user?.username ?? 'unknown'}</span>
            <span className="text-text-secondary text-xs">#{comment.id}</span>
            <span className="text-text-secondary text-xs">
              trong bài #{comment.post_id}
            </span>
            <span className="text-text-secondary text-xs">
              {new Date(comment.inserted_at).toLocaleString('vi-VN')}
            </span>
            {comment.parent_id && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-twitter-500/15 text-twitter-500 uppercase">
                trả lời
              </span>
            )}
            {deleted && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/15 text-red-500 uppercase">
                đã xoá
              </span>
            )}
          </div>

          <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-primary whitespace-pre-wrap break-words">
            {comment.body}
          </p>

          <div className="mt-2 text-xs text-text-secondary tabular-nums">
            ♥ {comment.likes_count}
          </div>

          {deleted && comment.deleted_reason && (
            <div className="mt-2 text-xs text-red-500">Lý do: {comment.deleted_reason}</div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Link
            href={`/posts/${comment.post_id}`}
            target="_blank"
            className="p-2 rounded-full text-text-secondary hover:bg-surface hover:text-text-primary transition-colors cursor-pointer"
            aria-label="Mở bài viết"
          >
            <ExternalLink size={16} />
          </Link>
          {deleted ? (
            <button
              onClick={onRestore}
              disabled={working}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-green-500/10 text-green-500 hover:bg-green-500/20 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={14} />
              Khôi phục
            </button>
          ) : (
            <button
              onClick={onDelete}
              disabled={working}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={14} />
              Xoá
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

function DeleteModal({
  comment,
  onClose,
  onDone,
}: {
  comment: AdminComment
  onClose: () => void
  onDone: (c: AdminComment) => void
}) {
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  async function submit() {
    setLoading(true)
    setError(null)
    try {
      const updated = await deleteAdminComment(comment.id, reason.trim() || undefined)
      onDone(updated)
    } catch (err: unknown) {
      const e = err as { detail?: string }
      setError(e.detail ?? 'Không thể xoá bình luận.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        className="bg-background border border-border rounded-2xl w-full max-w-md p-5"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-[1.05rem] font-bold mb-2">Xoá bình luận #{comment.id}?</h3>
        <p className="text-text-secondary text-sm mb-4">
          Bình luận sẽ biến mất khỏi thread nhưng vẫn được lưu để audit. Bạn có thể khôi phục sau.
        </p>
        <label className="block text-text-secondary text-xs font-medium mb-1">
          Lý do (tuỳ chọn)
        </label>
        <input
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="VD: spam, ngôn từ không phù hợp…"
          maxLength={255}
          className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-twitter-500 transition-colors"
        />
        {error && <p className="mt-2 text-red-500 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-full border border-border text-sm font-bold hover:bg-surface transition-colors cursor-pointer"
          >
            Huỷ
          </button>
          <button
            onClick={submit}
            disabled={loading}
            className="px-4 py-2 rounded-full bg-red-500 hover:bg-red-600 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Đang xoá…' : 'Xoá bình luận'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="text-center text-text-secondary text-sm py-10 border border-border rounded-xl">
      {text}
    </div>
  )
}
