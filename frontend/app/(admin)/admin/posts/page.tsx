'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Search, Trash2, RotateCcw, ExternalLink } from 'lucide-react'
import {
  listAdminPosts,
  deleteAdminPost,
  restoreAdminPost,
  type AdminPost,
  type AdminPostListParams,
} from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'

type Status = NonNullable<AdminPostListParams['status']>

export default function AdminPostsPage() {
  const [filter, setFilter] = useState<AdminPostListParams>({ status: 'all', limit: 30 })
  const [posts, setPosts] = useState<AdminPost[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<AdminPost | null>(null)
  const [actionId, setActionId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listAdminPosts(filter)
      setPosts(data)
    } catch {
      setError('Không tải được danh sách bài viết.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  function updatePost(p: AdminPost) {
    setPosts(prev => prev.map(x => (x.id === p.id ? p : x)))
  }

  async function handleRestore(p: AdminPost) {
    setActionId(p.id)
    try {
      const updated = await restoreAdminPost(p.id)
      updatePost(updated)
    } catch {
      setError('Không thể khôi phục bài viết.')
    } finally {
      setActionId(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6">
      <header className="mb-5">
        <h1 className="text-[1.5rem] font-bold">Bài viết</h1>
        <p className="text-text-secondary text-sm mt-1">
          Ẩn hoặc khôi phục bài viết. Bài đã ẩn sẽ không hiển thị trong feed.
        </p>
      </header>

      <Toolbar filter={filter} onChange={setFilter} />

      {error && (
        <div className="my-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {loading && posts.length === 0 ? (
          <Empty text="Đang tải…" />
        ) : posts.length === 0 ? (
          <Empty text="Không có bài viết nào." />
        ) : (
          posts.map(p => (
            <PostCard
              key={p.id}
              post={p}
              working={actionId === p.id}
              onDelete={() => setModal(p)}
              onRestore={() => handleRestore(p)}
            />
          ))
        )}
      </div>

      {modal && (
        <DeleteModal
          post={modal}
          onClose={() => setModal(null)}
          onDone={updated => {
            updatePost(updated)
            setModal(null)
          }}
        />
      )}
    </div>
  )
}

function Toolbar({
  filter,
  onChange,
}: {
  filter: AdminPostListParams
  onChange: (f: AdminPostListParams) => void
}) {
  const [q, setQ] = useState(filter.q ?? '')

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        onSubmit={e => {
          e.preventDefault()
          onChange({ ...filter, q: q.trim() || undefined })
        }}
        className="flex-1 min-w-[220px] relative"
      >
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
        />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Tìm trong nội dung bài viết…"
          className="w-full bg-surface border border-border rounded-full pl-9 pr-4 py-2 text-sm outline-none focus:border-twitter-500 transition-colors"
        />
      </form>

      <div className="flex gap-1 bg-surface border border-border rounded-full p-1">
        {(['all', 'active', 'deleted'] as Status[]).map(s => (
          <button
            key={s}
            onClick={() => onChange({ ...filter, status: s })}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              filter.status === s
                ? 'bg-twitter-500 text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {s === 'all' ? 'Tất cả' : s === 'active' ? 'Hoạt động' : 'Đã ẩn'}
          </button>
        ))}
      </div>
    </div>
  )
}

function PostCard({
  post,
  working,
  onDelete,
  onRestore,
}: {
  post: AdminPost
  working: boolean
  onDelete: () => void
  onRestore: () => void
}) {
  const deleted = !!post.deleted_at

  return (
    <article
      className={`border rounded-xl p-4 transition-colors ${
        deleted ? 'border-red-500/30 bg-red-500/[0.03]' : 'border-border bg-surface'
      }`}
    >
      <div className="flex items-start gap-3">
        {post.user && (
          <Avatar username={post.user.username} avatarUrl={post.user.avatar_url} size={36} />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold">
              @{post.user?.username ?? 'unknown'}
            </span>
            <span className="text-text-secondary text-xs">#{post.id}</span>
            <span className="text-text-secondary text-xs">
              {new Date(post.inserted_at).toLocaleString('vi-VN')}
            </span>
            {post.is_draft && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-yellow-500/15 text-yellow-500 uppercase">
                draft
              </span>
            )}
            {post.repost_of_id && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-twitter-500/15 text-twitter-500 uppercase">
                repost
              </span>
            )}
            {deleted && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/15 text-red-500 uppercase">
                đã ẩn
              </span>
            )}
          </div>

          <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-primary whitespace-pre-wrap break-words">
            {post.body || <span className="italic text-text-secondary">(không có nội dung)</span>}
          </p>

          <div className="mt-2 flex items-center gap-4 text-xs text-text-secondary tabular-nums">
            <span>♥ {post.likes_count}</span>
            <span>💬 {post.comments_count}</span>
            <span>↻ {post.reposts_count}</span>
          </div>

          {deleted && post.deleted_reason && (
            <div className="mt-2 text-xs text-red-500">Lý do: {post.deleted_reason}</div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {post.user && !deleted && (
            <Link
              href={`/posts/${post.id}`}
              target="_blank"
              className="p-2 rounded-full text-text-secondary hover:bg-surface hover:text-text-primary transition-colors cursor-pointer"
              aria-label="Mở bài viết"
            >
              <ExternalLink size={16} />
            </Link>
          )}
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
              Ẩn
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

function DeleteModal({
  post,
  onClose,
  onDone,
}: {
  post: AdminPost
  onClose: () => void
  onDone: (p: AdminPost) => void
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
      const updated = await deleteAdminPost(post.id, reason.trim() || undefined)
      onDone(updated)
    } catch (err: unknown) {
      const e = err as { detail?: string }
      setError(e.detail ?? 'Không thể ẩn bài viết.')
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
        <h3 className="text-[1.05rem] font-bold mb-2">Ẩn bài viết #{post.id}?</h3>
        <p className="text-text-secondary text-sm mb-4">
          Bài viết sẽ biến mất khỏi feed nhưng vẫn được lưu trong DB. Bạn có thể khôi phục sau.
        </p>
        <label className="block text-text-secondary text-xs font-medium mb-1">
          Lý do (tuỳ chọn)
        </label>
        <input
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="VD: spam, nội dung không phù hợp…"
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
            {loading ? 'Đang ẩn…' : 'Ẩn bài viết'}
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
