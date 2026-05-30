'use client'

import { useEffect, useRef, useState } from 'react'
import { Globe, ChevronDown, Image as ImageIcon, BarChart3, Smile, X, Film, Loader2 } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useHashtagAutocomplete } from '@/hooks/useHashtagAutocomplete'
import { Avatar } from '@/components/common/Avatar'
import { PollEditor } from './PollEditor'
import { uploadPostMedia, avatarSrc, type PollDraft, type ApiMedia } from '@/lib/api'

export const COMPOSER_MAX = 2000
export const COMPOSER_MAX_MEDIA = 4

export interface ComposerMediaItem {
  localId: string
  preview: string
  kind: 'image' | 'video'
  uploading: boolean
  error?: string
  remote?: ApiMedia
}

export function composerMediaIds(items: ComposerMediaItem[]): number[] {
  return items.map(m => m.remote?.id).filter((id): id is number => typeof id === 'number')
}

interface ActionConfig {
  label: string
  loadingLabel?: string
  onClick: () => void | Promise<void>
  /** Extra disable condition beyond empty/loading checks */
  extraDisabled?: boolean
  /** Tooltip when extraDisabled */
  disabledTitle?: string
  /** Skip the empty/over/loading guards (useful for cancel buttons) */
  alwaysEnabled?: boolean
}

interface PostComposerProps {
  content: string
  setContent: (v: string) => void
  poll: PollDraft | null
  setPoll: (p: PollDraft | null) => void
  media?: ComposerMediaItem[]
  setMedia?: React.Dispatch<React.SetStateAction<ComposerMediaItem[]>>
  placeholder?: string
  alwaysExpanded?: boolean
  autoFocus?: boolean
  allowPoll?: boolean
  allowMedia?: boolean
  showGlobe?: boolean
  primaryAction: ActionConfig
  secondaryAction?: ActionConfig
  errorMessage?: string | null
  loading?: boolean
}

const DEFAULT_POLL_DRAFT: PollDraft = { options: ['', ''], duration_seconds: 86400 }

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif'
const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime'
const MEDIA_ACCEPT = `${IMAGE_ACCEPT},${VIDEO_ACCEPT}`

export function PostComposer({
  content,
  setContent,
  poll,
  setPoll,
  media,
  setMedia,
  placeholder,
  alwaysExpanded = false,
  autoFocus = false,
  allowPoll = true,
  allowMedia = true,
  showGlobe = true,
  primaryAction,
  secondaryAction,
  errorMessage,
  loading = false,
}: PostComposerProps) {
  const { user } = useAuth()
  const [focused, setFocused] = useState(alwaysExpanded)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const ac = useHashtagAutocomplete({ content, setContent, textareaRef })

  const mediaItems = media ?? []
  const mediaEnabled = allowMedia && !!setMedia
  const canAddMedia = mediaEnabled && mediaItems.length < COMPOSER_MAX_MEDIA && !mediaItems.some(m => m.kind === 'video')
  const hasUploading = mediaItems.some(m => m.uploading)

  function handleFiles(files: FileList | null) {
    if (!files || !setMedia) return
    const remaining = COMPOSER_MAX_MEDIA - mediaItems.length
    const accepted = Array.from(files).slice(0, remaining)

    const additions: ComposerMediaItem[] = accepted.map(file => {
      const kind = file.type.startsWith('video/') ? 'video' : 'image'
      const localId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      return {
        localId,
        preview: URL.createObjectURL(file),
        kind,
        uploading: true,
      }
    })

    if (additions.length === 0) return
    setMedia(prev => [...prev, ...additions])

    additions.forEach(async (item, idx) => {
      const file = accepted[idx]
      try {
        const remote = await uploadPostMedia(file)
        setMedia(prev =>
          prev.map(m => m.localId === item.localId ? { ...m, uploading: false, remote } : m)
        )
      } catch (err: unknown) {
        const apiErr = err as Record<string, unknown>
        const msg = typeof apiErr?.detail === 'string' ? apiErr.detail : 'Tải lên thất bại'
        setMedia(prev =>
          prev.map(m => m.localId === item.localId ? { ...m, uploading: false, error: msg } : m)
        )
      }
    })
  }

  function removeMedia(localId: string) {
    if (!setMedia) return
    const item = mediaItems.find(m => m.localId === localId)
    if (item) URL.revokeObjectURL(item.preview)
    setMedia(prev => prev.filter(m => m.localId !== localId))
  }

  function triggerPicker() {
    if (!canAddMedia) return
    fileInputRef.current?.click()
  }

  const remaining = COMPOSER_MAX - content.length
  const over = remaining < 0
  const near = remaining <= 20 && !over
  const circumference = 2 * Math.PI * 10
  const offset = circumference * (1 - Math.min(content.length / COMPOSER_MAX, 1))

  const expanded = alwaysExpanded || focused

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      const el = textareaRef.current
      el.focus()
      const len = el.value.length
      el.setSelectionRange(len, len)
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
    }
  }, [autoFocus])

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value
    setContent(val)
    e.target.style.height = 'auto'
    e.target.style.height = e.target.scrollHeight + 'px'

    const cursor = e.target.selectionStart ?? val.length
    ac.handleTextChange(val, cursor, e.target)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    ac.handleKeyDown(e)
  }

  const hasMedia = mediaItems.length > 0
  const baseDisabled =
    !content.trim() ||
    over ||
    loading ||
    !user ||
    hasUploading
  const primaryDisabled = primaryAction.alwaysEnabled
    ? primaryAction.extraDisabled
    : baseDisabled || primaryAction.extraDisabled
  const secondaryDisabled = secondaryAction?.alwaysEnabled
    ? secondaryAction.extraDisabled
    : baseDisabled || secondaryAction?.extraDisabled

  return (
    <div className="w-full">
      {errorMessage && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {errorMessage}
        </div>
      )}
      <div className="flex gap-3">
        <Avatar
          username={user?.username ?? '?'}
          avatarUrl={user?.avatar_url}
          size={40}
          gradient={user ? undefined : 'from-twitter-500 to-twitter-600'}
          className="mt-0.5"
        />

        <div className="flex-1 min-w-0 pt-[9px] relative">
          {expanded && showGlobe && (
            <button className="text-twitter-500 text-[0.9375rem] font-bold mb-2 flex items-center gap-1.5 hover:bg-twitter-500/10 px-3 py-0.5 rounded-full -ml-3 transition-colors cursor-pointer">
              <Globe size={15} />
              <span>Mọi người</span>
              <ChevronDown size={14} />
            </button>
          )}

          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            disabled={!user || loading}
            placeholder={placeholder ?? (user ? 'Phán quyết của bạn là gì?' : 'Đăng nhập để đăng bài')}
            rows={expanded ? 3 : 1}
            className="w-full bg-transparent text-text-primary placeholder:text-text-secondary text-[0.9375rem] resize-none outline-none leading-[1.5625] cursor-text disabled:opacity-50 disabled:cursor-not-allowed"
          />

          {ac.suggestions.length > 0 && ac.caretPos && (
            <ul
              className="absolute z-50 bg-background border border-border/60 rounded-xl overflow-hidden"
              style={{ top: ac.caretPos.top, left: ac.caretPos.left, minWidth: '180px', maxWidth: '280px' }}
            >
              {ac.suggestions.map((tag, i) => (
                <li key={tag.name}>
                  <button
                    type="button"
                    onMouseDown={e => { e.preventDefault(); ac.insertHashtag(tag.name) }}
                    className={`
                      w-full text-left px-4 py-2.5 text-[0.9375rem] transition-colors cursor-pointer
                      ${i === ac.activeIndex
                        ? 'bg-twitter-500/10 text-twitter-500'
                        : 'text-text-primary hover:bg-surface'
                      }
                    `}
                  >
                    <span className="font-bold">#{tag.name}</span>
                    {tag.posts_count !== undefined && (
                      <span className="ml-2 text-text-secondary text-[0.8125rem]">
                        {tag.posts_count} bài viết
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {mediaEnabled && mediaItems.length > 0 && (
            <div
              className={`mt-2 grid gap-1 rounded-2xl overflow-hidden border border-border ${
                mediaItems.length === 1
                  ? 'grid-cols-1'
                  : mediaItems.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-2 grid-rows-2'
              }`}
            >
              {mediaItems.map((m, i) => {
                const isWide = mediaItems.length === 3 && i === 0
                const remoteSrc = m.remote ? avatarSrc(m.remote.url) : null
                return (
                  <div
                    key={m.localId}
                    className={`relative bg-surface ${isWide ? 'row-span-2' : ''}`}
                    style={{ aspectRatio: mediaItems.length === 1 ? '16 / 9' : '1 / 1' }}
                  >
                    {m.kind === 'image' ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={remoteSrc ?? m.preview}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <video
                        src={remoteSrc ?? m.preview}
                        className="w-full h-full object-cover"
                        muted
                        playsInline
                      />
                    )}

                    {m.uploading && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Loader2 size={28} className="animate-spin text-white" />
                      </div>
                    )}
                    {m.error && (
                      <div className="absolute inset-0 bg-red-500/60 flex items-center justify-center px-2 text-center">
                        <span className="text-white text-[12px] font-bold">{m.error}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => removeMedia(m.localId)}
                      aria-label="Xoá tệp"
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <X size={16} strokeWidth={2.5} />
                    </button>

                    {m.kind === 'video' && !m.uploading && !m.error && (
                      <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-bold flex items-center gap-1">
                        <Film size={11} /> VIDEO
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {allowPoll && poll && (
            <PollEditor
              value={poll}
              onChange={setPoll}
              onRemove={() => setPoll(null)}
            />
          )}

          {expanded && (
            <>
              {showGlobe && (
                <button className="text-twitter-500 text-[0.9375rem] font-bold flex items-center gap-1.5 hover:bg-twitter-500/10 px-3 py-1 rounded-full -ml-3 mt-1 mb-3 transition-colors cursor-pointer">
                  <Globe size={15} />
                  <span>Mọi người có thể trả lời</span>
                </button>
              )}

              <div className="border-t border-border -mx-4" />

              <div className="flex items-center justify-between pt-3">
                <div className="flex items-center gap-0.5 text-twitter-500 -ml-2">
                  {mediaEnabled && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={MEDIA_ACCEPT}
                        multiple
                        onChange={e => {
                          handleFiles(e.target.files)
                          e.target.value = ''
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        aria-label="Thêm ảnh/video"
                        onClick={triggerPicker}
                        disabled={!user || !canAddMedia}
                        title={mediaItems.some(m => m.kind === 'video') ? 'Mỗi bài chỉ được 1 video' : 'Thêm ảnh hoặc video'}
                        className="p-2 rounded-full hover:bg-twitter-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ImageIcon size={19} />
                      </button>
                    </>
                  )}
                  {allowPoll && (
                    <button
                      type="button"
                      aria-label="Tạo bình chọn"
                      onClick={() => setPoll(poll ? null : { ...DEFAULT_POLL_DRAFT, options: ['', ''] })}
                      disabled={!user || hasMedia}
                      className={`p-2 rounded-full transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        poll ? 'bg-twitter-500/10' : 'hover:bg-twitter-500/10'
                      }`}
                      title={poll ? 'Đóng bình chọn' : hasMedia ? 'Không kết hợp với media' : 'Tạo bình chọn'}
                    >
                      <BarChart3 size={19} />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Thêm emoji"
                    disabled
                    className="p-2 rounded-full hover:bg-twitter-500/10 transition-colors cursor-not-allowed opacity-60"
                  >
                    <Smile size={19} />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  {content.length > 0 && (
                    <div className="relative flex items-center justify-center w-8 h-8">
                      <svg width="28" height="28" className="-rotate-90">
                        <circle cx="14" cy="14" r="10" fill="none" stroke="var(--border)" strokeWidth="2.25" />
                        <circle
                          cx="14" cy="14" r="10"
                          fill="none"
                          stroke={over ? '#f4212e' : near ? '#ffd400' : '#1d9bf0'}
                          strokeWidth="2.25"
                          strokeDasharray={circumference}
                          strokeDashoffset={offset}
                          strokeLinecap="round"
                          style={{ transition: 'stroke-dashoffset 0.1s ease, stroke 0.15s ease' }}
                        />
                      </svg>
                      {remaining <= 20 && (
                        <span className={`absolute text-[10px] font-bold leading-none ${over ? 'text-red-500' : 'text-text-secondary'}`}>
                          {remaining}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="w-px h-5 bg-border" />

                  {secondaryAction && (
                    <button
                      onClick={() => secondaryAction.onClick()}
                      disabled={secondaryDisabled}
                      title={secondaryAction.extraDisabled ? secondaryAction.disabledTitle : undefined}
                      className="border border-border text-text-primary hover:bg-surface disabled:opacity-50 font-bold rounded-full px-4 py-[7px] text-[0.9375rem] transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {loading ? (secondaryAction.loadingLabel ?? '...') : secondaryAction.label}
                    </button>
                  )}

                  <button
                    onClick={() => primaryAction.onClick()}
                    disabled={primaryDisabled}
                    className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-5 py-[7px] text-[0.9375rem] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {loading ? (primaryAction.loadingLabel ?? '...') : primaryAction.label}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
