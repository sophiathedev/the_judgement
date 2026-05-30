'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { listDrafts, publishDraft, updateDraft, deletePost, type ApiPost } from '@/lib/api'
import { relativeTime } from '@/lib/post-utils'
import { renderHashtagContent } from '@/lib/render-content'
import { Avatar } from '@/components/common/Avatar'
import { PostComposer } from '@/components/feed/PostComposer'
import { useAuth } from '@/hooks/useAuth'

interface DraftCardProps {
  draft: ApiPost
  onPublish: (id: number) => void
  onDelete: (id: number) => void
  onSave: (id: number, body: string) => Promise<void>
}

function DraftCard({ draft, onPublish, onDelete, onSave }: DraftCardProps) {
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(draft.body)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function startEditing() {
    setEditContent(draft.body)
    setError(null)
    setEditing(true)
  }

  function cancelEditing() {
    setEditContent(draft.body)
    setError(null)
    setEditing(false)
  }

  async function handleSave() {
    const trimmed = editContent.trim()
    if (!trimmed) { setError('Nội dung không được để trống.'); return }
    if (trimmed === draft.body) { setEditing(false); return }
    setSaving(true)
    setError(null)
    try {
      await onSave(draft.id, trimmed)
      setEditing(false)
    } catch (err: unknown) {
      const apiErr = err as Record<string, unknown>
      const msg =
        (apiErr?.body as string[])?.[0] ??
        (apiErr?.detail as string) ??
        'Không thể lưu. Vui lòng thử lại.'
      setError(msg)
    } finally {
      setSaving(false)
    }
  }

  async function handlePublish() {
    setPublishing(true)
    await onPublish(draft.id)
    setPublishing(false)
  }

  return (
    <article className="px-4 py-4 border-b border-border">
      <div className="flex gap-3">
        {!editing && (
          <Avatar
            username={draft.user.username}
            avatarUrl={draft.user.avatar_url}
            size={40}
            className="mt-0.5"
          />
        )}

        <div className="flex-1 min-w-0">
          {!editing && (
            <div className="flex items-center gap-1 mb-1">
              <span className="font-bold text-text-primary text-[0.9375rem]">{draft.user.username}</span>
              <span className="text-text-secondary text-[0.9375rem]">@{draft.user.username}</span>
              <span className="text-text-secondary select-none">·</span>
              <span className="text-text-secondary text-[0.9375rem]">{relativeTime(draft.inserted_at)}</span>
              <span className="ml-auto text-[0.75rem] font-medium text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">
                Nháp
              </span>
            </div>
          )}

          {editing ? (
            <PostComposer
              content={editContent}
              setContent={setEditContent}
              poll={null}
              setPoll={() => {}}
              alwaysExpanded
              autoFocus
              allowPoll={false}
              loading={saving}
              errorMessage={error}
              primaryAction={{
                label: 'Lưu',
                loadingLabel: 'Đang lưu...',
                onClick: handleSave,
              }}
              secondaryAction={{
                label: 'Huỷ',
                onClick: cancelEditing,
                alwaysEnabled: true,
              }}
            />
          ) : (
            <>
              <p className="text-text-primary text-[0.9375rem] leading-[1.5625] whitespace-pre-wrap break-words">
                {renderHashtagContent(draft.body)}
              </p>

              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={handlePublish}
                  disabled={publishing}
                  className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-4 py-1.5 text-[0.8125rem] transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {publishing ? 'Đang đăng...' : 'Đăng ngay'}
                </button>
                <button
                  onClick={startEditing}
                  className="border border-border text-text-primary hover:bg-surface font-bold rounded-full px-4 py-1.5 text-[0.8125rem] transition-colors cursor-pointer"
                >
                  Chỉnh sửa
                </button>
                <button
                  onClick={() => onDelete(draft.id)}
                  className="border border-red-500/30 text-red-500 hover:bg-red-500/10 font-bold rounded-full px-4 py-1.5 text-[0.8125rem] transition-colors cursor-pointer ml-auto"
                >
                  Xoá
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

export default function DraftsPage() {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()
  const [drafts, setDrafts] = useState<ApiPost[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace('/login')
      return
    }

    let cancelled = false

    listDrafts()
      .then(data => {
        if (!cancelled) setDrafts(data)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const apiErr = err as Record<string, unknown>
        const msg =
          (typeof apiErr?.detail === 'string' ? apiErr.detail : null) ??
          'Không thể tải bản nháp. Vui lòng thử lại.'
        setError(msg)
      })

    return () => {
      cancelled = true
    }
  }, [authLoading, user, router])

  async function handlePublish(id: number) {
    await publishDraft(id)
    setDrafts(prev => (prev ?? []).filter(d => d.id !== id))
  }

  async function handleDelete(id: number) {
    await deletePost(id)
    setDrafts(prev => (prev ?? []).filter(d => d.id !== id))
  }

  async function handleSave(id: number, body: string) {
    const updated = await updateDraft(id, body)
    setDrafts(prev => (prev ?? []).map(d => d.id === id ? updated : d))
  }

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md px-4 py-3 border-b border-border">
        <h1 className="text-[1.25rem] font-black text-text-primary leading-tight">Bản nháp</h1>
        {drafts && (
          <p className="text-text-secondary text-[0.8125rem] mt-0.5">
            {drafts.length === 0 ? 'Không có bản nháp nào' : `${drafts.length} bản nháp`}
          </p>
        )}
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <p className="text-text-secondary text-[0.9375rem]">{error}</p>
        </div>
      ) : !drafts ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : drafts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <p className="text-text-secondary text-[0.9375rem]">Bạn chưa có bản nháp nào.</p>
        </div>
      ) : (
        drafts.map(draft => (
          <DraftCard
            key={draft.id}
            draft={draft}
            onPublish={handlePublish}
            onDelete={handleDelete}
            onSave={handleSave}
          />
        ))
      )}
    </div>
  )
}
