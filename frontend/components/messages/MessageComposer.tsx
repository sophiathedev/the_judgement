'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Send, X, Film, Loader2 } from 'lucide-react'
import { uploadMessageMedia, type ApiMessageMedia } from '@/lib/api'

interface Props {
  onSend: (body: string, mediaIds: number[]) => Promise<void> | void
  onTyping?: () => void
  disabled?: boolean
}

const MAX_BODY = 4000
const MAX_MEDIA = 4
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'

const IMAGE_MAX = 10 * 1024 * 1024
const VIDEO_MAX = 2 * 1024 * 1024 * 1024

interface DraftItem {
  localId: string
  file: File
  previewUrl: string
  kind: 'image' | 'video'
  uploading: boolean
  remoteId: number | null
  error: string | null
}

function makeLocalId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function detectKind(file: File): 'image' | 'video' | null {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  return null
}

export function MessageComposer({ onSend, onTyping, disabled = false }: Props) {
  const [body, setBody] = useState('')
  const [drafts, setDrafts] = useState<DraftItem[]>([])
  const [sending, setSending] = useState(false)
  const [globalError, setGlobalError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const trimmed = body.trim()
  const allUploaded = drafts.every(d => d.remoteId != null && !d.error)
  const hasMedia = drafts.length > 0
  const hasContent = trimmed.length > 0 || hasMedia
  const canSend =
    !disabled &&
    !sending &&
    hasContent &&
    trimmed.length <= MAX_BODY &&
    (drafts.length === 0 || allUploaded)

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      drafts.forEach(d => URL.revokeObjectURL(d.previewUrl))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function autoResize() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }

  const upload = useCallback(async (item: DraftItem) => {
    try {
      const m = await uploadMessageMedia(item.file)
      setDrafts(prev =>
        prev.map(d =>
          d.localId === item.localId
            ? { ...d, uploading: false, remoteId: m.id, error: null }
            : d,
        ),
      )
    } catch {
      setDrafts(prev =>
        prev.map(d =>
          d.localId === item.localId
            ? { ...d, uploading: false, error: 'Tải lên lỗi' }
            : d,
        ),
      )
    }
  }, [])

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setGlobalError(null)
    const slots = MAX_MEDIA - drafts.length
    const picked = Array.from(files).slice(0, slots)

    const accepted: DraftItem[] = []
    for (const file of picked) {
      const kind = detectKind(file)
      if (!kind) {
        setGlobalError('Định dạng không hỗ trợ.')
        continue
      }
      const max = kind === 'video' ? VIDEO_MAX : IMAGE_MAX
      if (file.size > max) {
        setGlobalError(
          kind === 'video' ? 'Video vượt quá 2GB.' : 'Ảnh vượt quá 10MB.',
        )
        continue
      }
      accepted.push({
        localId: makeLocalId(),
        file,
        previewUrl: URL.createObjectURL(file),
        kind,
        uploading: true,
        remoteId: null,
        error: null,
      })
    }

    if (accepted.length > 0) {
      setDrafts(prev => [...prev, ...accepted])
      accepted.forEach(upload)
    }
  }

  function removeDraft(localId: string) {
    setDrafts(prev => {
      const target = prev.find(d => d.localId === localId)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter(d => d.localId !== localId)
    })
  }

  async function handleSend() {
    if (!canSend) return
    const text = trimmed
    const mediaIds = drafts.map(d => d.remoteId!).filter(Boolean)
    setSending(true)
    try {
      await onSend(text, mediaIds)
      setBody('')
      drafts.forEach(d => URL.revokeObjectURL(d.previewUrl))
      setDrafts([])
      requestAnimationFrame(autoResize)
    } catch {
      // Giữ nguyên drafts + body để user thử lại
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="sticky bottom-0 bg-background border-t border-border px-3 py-3">
      {globalError && (
        <div className="mb-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs">
          {globalError}
        </div>
      )}

      {drafts.length > 0 && (
        <div className="flex gap-2 mb-2 flex-wrap">
          {drafts.map(d => (
            <div
              key={d.localId}
              className="relative w-20 h-20 rounded-lg overflow-hidden bg-surface border border-border shrink-0"
            >
              {d.kind === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={d.previewUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <video
                  src={d.previewUrl}
                  className="w-full h-full object-cover"
                  muted
                />
              )}

              {d.kind === 'video' && !d.uploading && (
                <div className="absolute bottom-0.5 left-0.5 bg-black/60 text-white px-1 rounded text-[10px] flex items-center gap-0.5">
                  <Film size={10} />
                </div>
              )}

              {d.uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <Loader2 size={20} className="animate-spin text-white" />
                </div>
              )}

              {d.error && (
                <div className="absolute inset-0 flex items-center justify-center bg-red-500/70 text-white text-[10px] text-center px-1">
                  {d.error}
                </div>
              )}

              <button
                type="button"
                onClick={() => removeDraft(d.localId)}
                aria-label="Xoá"
                className="absolute top-0.5 right-0.5 bg-black/60 hover:bg-black/80 text-white rounded-full p-0.5 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2 bg-surface rounded-2xl px-3 py-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || drafts.length >= MAX_MEDIA}
          aria-label="Thêm ảnh hoặc video"
          className="p-2 rounded-full text-twitter-500 hover:bg-twitter-500/10 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <ImageIcon size={20} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={e => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />

        <textarea
          ref={textareaRef}
          value={body}
          onChange={e => {
            setBody(e.target.value)
            autoResize()
            onTyping?.()
          }}
          onKeyDown={handleKeyDown}
          placeholder="Nhập tin nhắn…"
          rows={1}
          disabled={disabled}
          className="flex-1 bg-transparent text-text-primary placeholder:text-text-secondary text-[0.9375rem] outline-none resize-none leading-snug py-1.5 max-h-[160px]"
        />

        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          aria-label="Gửi"
          className="p-2 rounded-full text-twitter-500 hover:bg-twitter-500/10 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <Send size={20} />
        </button>
      </div>
    </div>
  )
}
