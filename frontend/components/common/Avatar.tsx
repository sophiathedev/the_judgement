'use client'

import { avatarSrc } from '@/lib/api'
import { avatarColor } from '@/lib/post-utils'

interface AvatarProps {
  username: string
  avatarUrl?: string | null
  /** Đường kính (px) */
  size: number
  className?: string
  /** Override màu gradient. Mặc định lấy theo `avatarColor(username)`. */
  gradient?: string
}

/**
 * Avatar dùng chung. Có ảnh thì hiển thị, không thì fallback initial chữ cái đầu
 * trên nền gradient (deterministic theo username).
 */
export function Avatar({ username, avatarUrl, size, className = '', gradient }: AvatarProps) {
  const src = avatarSrc(avatarUrl)
  const initial = username[0]?.toUpperCase() ?? '?'
  const fontSize = Math.max(Math.round(size * 0.42), 11)
  const gradientCls = gradient ?? avatarColor(username)

  return (
    <div
      style={{ width: size, height: size, fontSize }}
      className={`rounded-full bg-gradient-to-br ${gradientCls} flex items-center justify-center shrink-0 text-white font-bold overflow-hidden ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="w-full h-full object-cover" />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  )
}
