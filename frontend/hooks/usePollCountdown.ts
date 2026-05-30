'use client'

import { useEffect, useState } from 'react'

/**
 * Tính label countdown từ `closesAt` (ISO string). Tự cập nhật mỗi phút.
 *
 * Trả:
 * - `label`: "Còn 2 giờ", "Còn 15 phút", "Đã kết thúc"
 * - `closed`: true nếu `closesAt <= now`
 */
export function usePollCountdown(closesAt: string): { label: string; closed: boolean } {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const target = new Date(closesAt).getTime()
    const initialDiff = target - Date.now()
    if (initialDiff <= 0) return

    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [closesAt])

  const target = new Date(closesAt).getTime()
  const diff = target - now

  if (diff <= 0) return { label: 'Đã kết thúc', closed: true }

  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  let label: string
  if (days > 0) label = `Còn ${days} ngày`
  else if (hours > 0) label = `Còn ${hours} giờ`
  else if (minutes > 0) label = `Còn ${minutes} phút`
  else label = 'Sắp kết thúc'

  return { label, closed: false }
}
