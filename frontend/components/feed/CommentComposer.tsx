'use client'

import { useState, useRef, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { createComment, type ApiComment } from '@/lib/api'
import { useHashtagAutocomplete } from '@/hooks/useHashtagAutocomplete'
import { Avatar } from '@/components/common/Avatar'

const MAX = 1000

interface Props {
  postId: number
  parentId?: number | null
  placeholder?: string
  autoFocus?: boolean
  onSubmitted: (c: ApiComment) => void
  onCancel?: () => void
}

export function CommentComposer({
  postId,
  parentId = null,
  placeholder,
  autoFocus = false,
  onSubmitted,
  onCancel,
}: Props) {
  const { user } = useAuth()
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const ac = useHashtagAutocomplete({ content, setContent, textareaRef })

  const remaining     = MAX - content.length
  const over          = remaining < 0
  const near          = remaining <= 20 && !over
  const circumference = 2 * Math.PI * 10
  const offset        = circumference * (1 - Math.min(content.length / MAX, 1))

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus()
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

  async function handleSubmit() {
    const trimmed = content.trim()
    if (!trimmed || over || loading || !user) return

    setLoading(true)
    setError(null)
    try {
      const comment = await createComment(postId, trimmed, parentId)
      setContent('')
      ac.close()
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
      onSubmitted(comment)
    } catch (err: unknown) {
      const apiErr = err as Record<string, unknown>
      const msg =
        (apiErr?.body as string[])?.[0] ??
        (apiErr?.detail as string) ??
        'Không gửi được bình luận. Vui lòng thử lại.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const resolvedPlaceholder =
    placeholder ?? (parentId ? 'Trả lời...' : 'Viết bình luận...')

  return (
    <div className="px-4 py-3 border-b border-border">
      {error && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {error}
        </div>
      )}
      <div className="flex gap-3">
        <Avatar
          username={user?.username ?? '?'}
          avatarUrl={user?.avatar_url}
          size={36}
          gradient={user ? undefined : 'from-twitter-500 to-twitter-600'}
          className="mt-0.5"
        />

        <div className="flex-1 min-w-0 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            disabled={!user || loading}
            placeholder={user ? resolvedPlaceholder : 'Đăng nhập để bình luận'}
            rows={1}
            className="w-full bg-transparent text-text-primary placeholder:text-text-secondary text-[0.9375rem] resize-none outline-none leading-[1.5625] cursor-text disabled:opacity-50 disabled:cursor-not-allowed py-1.5"
          />

          {/* Hashtag autocomplete */}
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

          <div className="flex items-center justify-end gap-3 pt-2">
            {content.length > 0 && (
              <div className="relative flex items-center justify-center w-7 h-7">
                <svg width="24" height="24" className="-rotate-90">
                  <circle cx="12" cy="12" r="9" fill="none" stroke="var(--border)" strokeWidth="2" />
                  <circle
                    cx="12" cy="12" r="9"
                    fill="none"
                    stroke={over ? '#f4212e' : near ? '#ffd400' : '#1d9bf0'}
                    strokeWidth="2"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    style={{ transition: 'stroke-dashoffset 0.1s ease, stroke 0.15s ease' }}
                  />
                </svg>
                {remaining <= 20 && (
                  <span className={`absolute text-[9px] font-bold leading-none ${over ? 'text-red-500' : 'text-text-secondary'}`}>
                    {remaining}
                  </span>
                )}
              </div>
            )}

            {onCancel && (
              <button
                onClick={onCancel}
                className="text-text-secondary hover:text-text-primary text-[0.875rem] font-semibold px-3 py-1.5 rounded-full hover:bg-surface transition-colors cursor-pointer"
              >
                Huỷ
              </button>
            )}

            <button
              onClick={handleSubmit}
              disabled={!content.trim() || over || loading || !user}
              className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-4 py-1.5 text-[0.875rem] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? 'Đang gửi...' : parentId ? 'Trả lời' : 'Bình luận'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
