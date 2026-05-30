// Tuỳ chọn hiển thị / thông báo lưu trong localStorage.
// Chỉ áp dụng phía client — không gửi lên server. Phục vụ UX nhẹ nhàng,
// không cần migration backend.

export interface DisplayPreferences {
  autoplayVideos: boolean
  reduceMotion: boolean
  compactDensity: boolean
  largeText: boolean
}

export interface NotificationPreferences {
  soundEnabled: boolean
  desktopEnabled: boolean
  mentionsOnly: boolean
}

const DISPLAY_DEFAULTS: DisplayPreferences = {
  autoplayVideos: true,
  reduceMotion: false,
  compactDensity: false,
  largeText: false,
}

const NOTIF_DEFAULTS: NotificationPreferences = {
  soundEnabled: true,
  desktopEnabled: false,
  mentionsOnly: false,
}

const DISPLAY_KEY = 'tj_display_prefs'
const NOTIF_KEY = 'tj_notif_prefs'

function isBrowser() {
  return typeof window !== 'undefined'
}

function read<T>(key: string, defaults: T): T {
  if (!isBrowser()) return defaults
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<T>
    return { ...defaults, ...parsed }
  } catch {
    return defaults
  }
}

function write<T>(key: string, value: T) {
  if (!isBrowser()) return
  localStorage.setItem(key, JSON.stringify(value))
}

export function getDisplayPrefs(): DisplayPreferences {
  return read(DISPLAY_KEY, DISPLAY_DEFAULTS)
}

export function setDisplayPrefs(prefs: DisplayPreferences) {
  write(DISPLAY_KEY, prefs)
  applyDisplayPrefs(prefs)
}

export function getNotifPrefs(): NotificationPreferences {
  return read(NOTIF_KEY, NOTIF_DEFAULTS)
}

export function setNotifPrefs(prefs: NotificationPreferences) {
  write(NOTIF_KEY, prefs)
}

// Áp dụng các pref hiển thị bằng cách gắn class/attribute lên <html>.
// Các thành phần khác chỉ cần đọc class qua CSS — không cần subscribe.
export function applyDisplayPrefs(prefs: DisplayPreferences) {
  if (!isBrowser()) return
  const root = document.documentElement
  root.classList.toggle('reduce-motion', prefs.reduceMotion)
  root.classList.toggle('compact', prefs.compactDensity)
  root.classList.toggle('large-text', prefs.largeText)
  root.dataset.autoplay = prefs.autoplayVideos ? 'on' : 'off'
}

// Gọi 1 lần khi app khởi động để khôi phục prefs.
export function bootstrapPreferences() {
  applyDisplayPrefs(getDisplayPrefs())
}
