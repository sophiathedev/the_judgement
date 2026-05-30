'use client'

import { useState } from 'react'
import { createPost, type ApiPost, type PollDraft } from '@/lib/api'
import { PostComposer, composerMediaIds, type ComposerMediaItem } from './PostComposer'

type SubmitMode = 'publish' | 'draft'

interface Props {
  onPost?: (post: ApiPost) => void
}

export function ComposeBar({ onPost }: Props) {
  const [content, setContent] = useState('')
  const [poll, setPoll] = useState<PollDraft | null>(null)
  const [media, setMedia] = useState<ComposerMediaItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function validatePoll(p: PollDraft): string | null {
    const trimmed = p.options.map(o => o.trim())
    if (trimmed.some(o => o.length === 0)) return 'Vui lòng nhập đầy đủ các lựa chọn bình chọn.'
    if (trimmed.length < 2 || trimmed.length > 10) return 'Bình chọn cần 2-10 lựa chọn.'
    return null
  }

  async function handleSubmit(mode: SubmitMode) {
    const trimmed = content.trim()
    if (!trimmed || loading) return

    let pollPayload: PollDraft | undefined
    if (mode === 'publish' && poll) {
      const err = validatePoll(poll)
      if (err) { setError(err); return }
      pollPayload = {
        options: poll.options.map(o => o.trim()),
        duration_seconds: poll.duration_seconds,
      }
    }

    setLoading(true)
    setError(null)
    try {
      const mediaIds = mode === 'publish' ? composerMediaIds(media) : []
      const post = await createPost(trimmed, mode === 'draft', pollPayload, mediaIds)
      setContent('')
      setPoll(null)
      setMedia([])
      if (mode === 'publish') onPost?.(post)
    } catch (err: unknown) {
      const apiErr = err as Record<string, unknown>
      const msg =
        (apiErr?.body as string[])?.[0] ??
        (apiErr?.detail as string) ??
        'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 py-3 border-b border-border">
      <PostComposer
        content={content}
        setContent={setContent}
        poll={poll}
        setPoll={setPoll}
        media={media}
        setMedia={setMedia}
        loading={loading}
        errorMessage={error}
        primaryAction={{
          label: 'Phán xét',
          loadingLabel: 'Đang gửi...',
          onClick: () => handleSubmit('publish'),
        }}
        secondaryAction={{
          label: 'Lưu nháp',
          loadingLabel: '...',
          onClick: () => handleSubmit('draft'),
          extraDisabled: !!poll || media.length > 0,
          disabledTitle: 'Bình chọn/Media chỉ áp dụng khi đăng bài',
        }}
      />
    </div>
  )
}
