'use client'

import { useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { uploadAvatar, avatarSrc } from '@/lib/api'
import { avatarColor } from '@/lib/post-utils'
import { useAuth } from '@/hooks/useAuth'

interface ProfileAvatarProps {
  username: string
  avatarUrl: string | null
  editable: boolean
  onUpdated?: (newUrl: string) => void
}

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = 'image/jpeg,image/png,image/webp,image/gif'

export function ProfileAvatar({ username, avatarUrl, editable, onUpdated }: ProfileAvatarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { updateAvatar } = useAuth()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)

  const initial = username[0]?.toUpperCase() ?? '?'
  const src = localPreview ?? avatarSrc(avatarUrl)

  async function handleFile(file: File) {
    setError(null)

    if (!ACCEPTED.split(',').includes(file.type)) {
      setError('Định dạng không hợp lệ (JPG/PNG/WEBP/GIF).')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Ảnh quá lớn (tối đa 5MB).')
      return
    }

    // Optimistic preview
    const previewUrl = URL.createObjectURL(file)
    setLocalPreview(previewUrl)
    setUploading(true)

    try {
      const res = await uploadAvatar(file)
      onUpdated?.(res.avatar_url)
      updateAvatar(res.avatar_url)
      // server URL sẽ override local preview ở lần render kế (avatarUrl prop đổi)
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
    <div className="relative">
      <div
        className={`-mt-[68px] w-[136px] h-[136px] rounded-full border-4 border-background bg-gradient-to-br ${avatarColor(username)} flex items-center justify-center shrink-0 overflow-hidden relative ${
          editable ? 'group cursor-pointer' : ''
        }`}
        onClick={triggerPicker}
        role={editable ? 'button' : undefined}
        aria-label={editable ? 'Đổi ảnh đại diện' : undefined}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Ảnh đại diện của ${username}`} className="w-full h-full object-cover" />
        ) : (
          <span className="text-white text-[2.75rem] font-black">{initial}</span>
        )}

        {editable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/45 transition-colors text-white opacity-0 group-hover:opacity-100">
            {uploading ? (
              <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Camera size={28} strokeWidth={1.75} />
            )}
          </div>
        )}

        {uploading && !editable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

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
        <p className="absolute left-0 top-[140px] text-[#f4212e] text-[0.8125rem] whitespace-nowrap">
          {error}
        </p>
      )}
    </div>
  )
}
