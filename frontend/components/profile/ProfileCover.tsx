'use client'

import { useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { avatarSrc, uploadCover } from '@/lib/api'

interface ProfileCoverProps {
  coverUrl: string | null
  editable: boolean
  onUpdated?: (newUrl: string) => void
}

const MAX_BYTES = 8 * 1024 * 1024
const ACCEPTED = 'image/jpeg,image/png,image/webp,image/gif'

const DEFAULT_GRADIENT =
  'linear-gradient(135deg, var(--surface), color-mix(in srgb, #1d9bf0 20%, var(--surface)))'

export function ProfileCover({ coverUrl, editable, onUpdated }: ProfileCoverProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)

  const src = localPreview ?? avatarSrc(coverUrl)

  async function handleFile(file: File) {
    setError(null)

    if (!ACCEPTED.split(',').includes(file.type)) {
      setError('Định dạng không hợp lệ (JPG/PNG/WEBP/GIF).')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Ảnh quá lớn (tối đa 8MB).')
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setLocalPreview(previewUrl)
    setUploading(true)

    try {
      const res = await uploadCover(file)
      onUpdated?.(res.cover_url)
      setLocalPreview(null)
      URL.revokeObjectURL(previewUrl)
    } catch (err) {
      URL.revokeObjectURL(previewUrl)
      setLocalPreview(null)
      const message =
        typeof err === 'object' && err !== null && 'detail' in err
          ? String((err as { detail: unknown }).detail)
          : 'Không thể tải lên. Thử lại sau.'
      setError(message)
    } finally {
      setUploading(false)
    }
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) handleFile(file)
  }

  function triggerPicker() {
    if (!editable || uploading) return
    inputRef.current?.click()
  }

  return (
    <div
      className={`h-[200px] relative ${editable ? 'group cursor-pointer' : ''}`}
      style={
        src
          ? { backgroundImage: `url(${src})`, backgroundSize: 'cover', backgroundPosition: 'center' }
          : { background: DEFAULT_GRADIENT }
      }
      onClick={triggerPicker}
      role={editable ? 'button' : undefined}
      aria-label={editable ? 'Đổi ảnh bìa' : undefined}
    >
      {editable && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/40 transition-colors text-white opacity-0 group-hover:opacity-100">
          {uploading ? (
            <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <Camera size={28} strokeWidth={1.75} />
          )}
        </div>
      )}

      {uploading && !editable && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
          <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {editable && (
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED}
          onChange={onPickFile}
          className="hidden"
        />
      )}

      {error && (
        <p className="absolute left-4 bottom-2 text-[#f4212e] text-[0.8125rem] bg-background/85 px-2 py-1 rounded">
          {error}
        </p>
      )}
    </div>
  )
}
