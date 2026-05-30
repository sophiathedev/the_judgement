const SEC = 1000
const MIN = 60 * SEC
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export function formatRelativeTime(iso: string): string {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Date.now() - t
  if (diff < MIN) return 'vừa xong'
  if (diff < HOUR) return `${Math.floor(diff / MIN)}p`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}g`
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}ng`
  const d = new Date(t)
  return `${d.getDate()}/${d.getMonth() + 1}`
}

export function formatMessageTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const hh = d.getHours().toString().padStart(2, '0')
  const mm = d.getMinutes().toString().padStart(2, '0')
  return `${hh}:${mm}`
}

export function formatDayDivider(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const isToday =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  if (isToday) return 'Hôm nay'
  const yest = new Date()
  yest.setDate(yest.getDate() - 1)
  const isYesterday =
    d.getDate() === yest.getDate() &&
    d.getMonth() === yest.getMonth() &&
    d.getFullYear() === yest.getFullYear()
  if (isYesterday) return 'Hôm qua'
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`
}
