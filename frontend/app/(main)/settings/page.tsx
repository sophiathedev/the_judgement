'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Lock,
  Camera,
  ImageIcon,
  Bell,
  Volume2,
  Monitor,
  PlayCircle,
  Zap,
  Type as TypeIcon,
  LayoutPanelTop,
  LogOut,
  Shield,
  Info,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import {
  getMe,
  updateEmail,
  updatePassword,
  updatePrivacy,
  uploadAvatar,
  uploadCover,
  avatarSrc,
  type ApiSelf,
} from '@/lib/api'
import {
  getDisplayPrefs,
  setDisplayPrefs,
  getNotifPrefs,
  setNotifPrefs,
  type DisplayPreferences,
  type NotificationPreferences,
} from '@/lib/preferences'
import { clearStoredTokens, clearStoredUser, isAdmin } from '@/lib/auth'
import { Avatar } from '@/components/common/Avatar'

interface FormFeedback {
  type: 'success' | 'error'
  message: string
}

// ─── UI primitives ───────────────────────────────────────────────────────────

function SectionHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="px-4 py-3 border-b border-border">
      <h2 className="text-[1.0625rem] font-bold text-text-primary">{title}</h2>
      {description && (
        <p className="text-text-secondary text-[0.8125rem] mt-1 leading-snug">{description}</p>
      )}
    </div>
  )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-text-secondary text-[0.8125rem] font-medium mb-1">{children}</label>
  )
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

function TextInput({ invalid, className = '', ...props }: InputProps) {
  return (
    <input
      {...props}
      className={`
        w-full bg-background border rounded-md px-3 py-2.5
        text-text-primary text-[0.9375rem]
        outline-none transition-colors
        focus:border-twitter-500
        disabled:opacity-60 disabled:cursor-not-allowed
        ${invalid ? 'border-red-500' : 'border-border'}
        ${className}
      `}
    />
  )
}

function Feedback({ feedback }: { feedback: FormFeedback | null }) {
  if (!feedback) return null
  const color =
    feedback.type === 'success'
      ? 'text-twitter-500 bg-twitter-500/10 border-twitter-500/30'
      : 'text-red-500 bg-red-500/10 border-red-500/30'
  return (
    <div className={`mt-3 px-3 py-2 rounded-md border text-[0.8125rem] ${color}`}>
      {feedback.message}
    </div>
  )
}

function ToggleRow({
  Icon,
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  Icon: typeof Lock
  title: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className="w-full flex items-start gap-3 text-left p-3 rounded-md hover:bg-surface transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Icon size={20} className="text-twitter-500 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="text-text-primary text-[0.9375rem] font-bold">{title}</div>
        {description && (
          <p className="text-text-secondary text-[0.8125rem] mt-1 leading-snug">{description}</p>
        )}
      </div>
      <Switch checked={checked} />
    </button>
  )
}

function Switch({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={`
        shrink-0 mt-1 inline-flex items-center w-11 h-6 rounded-full border transition-colors
        ${checked ? 'bg-twitter-500 border-twitter-500' : 'bg-background border-border'}
      `}
    >
      <span
        className={`
          w-5 h-5 rounded-full bg-white shadow-md transform transition-transform
          ${checked ? 'translate-x-[22px]' : 'translate-x-[2px]'}
        `}
      />
    </span>
  )
}

function pickError(err: unknown, fallback: string): string {
  if (typeof err !== 'object' || err === null) return fallback
  const e = err as Record<string, unknown>
  if (typeof e.detail === 'string') return e.detail
  if (e.errors && typeof e.errors === 'object') {
    const errs = e.errors as Record<string, string[]>
    const firstKey = Object.keys(errs)[0]
    if (firstKey && Array.isArray(errs[firstKey]) && errs[firstKey][0]) {
      const labelMap: Record<string, string> = {
        email: 'Email',
        password: 'Mật khẩu',
        password_confirmation: 'Xác nhận mật khẩu',
      }
      return `${labelMap[firstKey] ?? firstKey}: ${errs[firstKey][0]}`
    }
  }
  return fallback
}

// ─── Profile photos (avatar + cover) ─────────────────────────────────────────

function ProfilePhotosSection({
  me,
  onChange,
}: {
  me: ApiSelf
  onChange: (next: ApiSelf) => void
}) {
  const { updateAvatar: updateAvatarCtx } = useAuth()
  const [feedback, setFeedback] = useState<FormFeedback | null>(null)
  const [busy, setBusy] = useState<'avatar' | 'cover' | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)

  async function handleAvatar(file: File) {
    setBusy('avatar')
    setFeedback(null)
    try {
      const { avatar_url } = await uploadAvatar(file)
      onChange({ ...me, avatar_url })
      updateAvatarCtx(avatar_url)
      setFeedback({ type: 'success', message: 'Đã cập nhật ảnh đại diện.' })
    } catch (err) {
      setFeedback({ type: 'error', message: pickError(err, 'Không thể tải ảnh lên.') })
    } finally {
      setBusy(null)
    }
  }

  async function handleCover(file: File) {
    setBusy('cover')
    setFeedback(null)
    try {
      const { cover_url } = await uploadCover(file)
      onChange({ ...me, cover_url })
      setFeedback({ type: 'success', message: 'Đã cập nhật ảnh bìa.' })
    } catch (err) {
      setFeedback({ type: 'error', message: pickError(err, 'Không thể tải ảnh bìa lên.') })
    } finally {
      setBusy(null)
    }
  }

  const coverUrl = avatarSrc(me.cover_url)

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Ảnh hồ sơ"
        description="Ảnh đại diện (tối đa 5MB) và ảnh bìa (tối đa 8MB). JPG/PNG/WEBP/GIF."
      />

      <div className="px-4 py-4 space-y-5">
        {/* Cover */}
        <div>
          <FieldLabel>Ảnh bìa</FieldLabel>
          <div
            className="relative w-full h-36 sm:h-44 rounded-lg overflow-hidden border border-border bg-surface group cursor-pointer"
            onClick={() => coverInputRef.current?.click()}
          >
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverUrl}
                alt="Ảnh bìa"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-text-secondary">
                <ImageIcon size={28} />
              </div>
            )}
            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm font-bold">
              <Camera size={20} className="mr-2" />
              {busy === 'cover' ? 'Đang tải lên...' : 'Đổi ảnh bìa'}
            </div>
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0]
              if (f) handleCover(f)
              e.target.value = ''
            }}
          />
        </div>

        {/* Avatar */}
        <div>
          <FieldLabel>Ảnh đại diện</FieldLabel>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="relative group rounded-full overflow-hidden cursor-pointer focus:outline-none focus:ring-2 focus:ring-twitter-500"
              aria-label="Đổi ảnh đại diện"
            >
              <Avatar username={me.username} avatarUrl={me.avatar_url} size={80} />
              <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                <Camera size={22} />
              </span>
            </button>
            <div className="flex flex-col gap-1">
              <button
                onClick={() => avatarInputRef.current?.click()}
                disabled={busy === 'avatar'}
                className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-4 py-1.5 text-sm transition-colors cursor-pointer"
              >
                {busy === 'avatar' ? 'Đang tải lên...' : 'Đổi ảnh'}
              </button>
              <span className="text-text-secondary text-xs">
                Hình vuông sẽ trông đẹp nhất.
              </span>
            </div>
          </div>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0]
              if (f) handleAvatar(f)
              e.target.value = ''
            }}
          />
        </div>

        <Feedback feedback={feedback} />
      </div>
    </section>
  )
}

// ─── Account info ────────────────────────────────────────────────────────────

function AccountSection({
  me,
  onChange,
}: {
  me: ApiSelf
  onChange: (next: ApiSelf) => void
}) {
  const [email, setEmail] = useState(me.email)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<FormFeedback | null>(null)

  const dirty = email.trim() !== me.email

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!dirty || saving) return
    setSaving(true)
    setFeedback(null)
    try {
      const updated = await updateEmail(email.trim())
      onChange(updated)
      setFeedback({ type: 'success', message: 'Đã cập nhật email.' })
    } catch (err) {
      setFeedback({ type: 'error', message: pickError(err, 'Không thể cập nhật email.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Thông tin tài khoản"
        description="Quản lý tên đăng nhập và email liên hệ của bạn."
      />
      <form onSubmit={handleSubmit} className="px-4 py-4 space-y-4">
        <div>
          <FieldLabel>Tên đăng nhập</FieldLabel>
          <TextInput value={me.username} disabled readOnly />
          <p className="text-text-secondary text-[0.75rem] mt-1">
            Tên đăng nhập không thể thay đổi.
          </p>
        </div>

        <div>
          <FieldLabel>Email</FieldLabel>
          <TextInput
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>

        <div>
          <FieldLabel>Vai trò</FieldLabel>
          <div className="flex items-center gap-2">
            <RoleBadge role={me.role} />
            {isAdmin(me) && (
              <Link
                href="/admin"
                className="text-twitter-500 hover:text-twitter-600 text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                Mở bảng điều khiển <ExternalLink size={14} />
              </Link>
            )}
          </div>
        </div>

        <Feedback feedback={feedback} />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!dirty || saving}
            className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-5 py-2 text-[0.875rem] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </section>
  )
}

function RoleBadge({ role }: { role: ApiSelf['role'] }) {
  const styles =
    role === 'superuser'
      ? 'bg-purple-500/15 text-purple-400'
      : role === 'admin'
      ? 'bg-twitter-500/15 text-twitter-500'
      : 'bg-surface text-text-secondary border border-border'

  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${styles}`}
    >
      {role}
    </span>
  )
}

// ─── Password ────────────────────────────────────────────────────────────────

function PasswordSection() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<FormFeedback | null>(null)

  const filled = current && next && confirm
  const mismatch = next && confirm && next !== confirm

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!filled || saving) return
    if (mismatch) {
      setFeedback({ type: 'error', message: 'Mật khẩu xác nhận không khớp.' })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      await updatePassword(current, next, confirm)
      setCurrent('')
      setNext('')
      setConfirm('')
      setFeedback({ type: 'success', message: 'Đã đổi mật khẩu.' })
    } catch (err) {
      setFeedback({ type: 'error', message: pickError(err, 'Không thể đổi mật khẩu.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Đổi mật khẩu"
        description="Nhập mật khẩu hiện tại và mật khẩu mới (tối thiểu 6 ký tự)."
      />
      <form onSubmit={handleSubmit} className="px-4 py-4 space-y-4">
        <div>
          <FieldLabel>Mật khẩu hiện tại</FieldLabel>
          <TextInput
            type="password"
            value={current}
            onChange={e => setCurrent(e.target.value)}
            autoComplete="current-password"
          />
        </div>

        <div>
          <FieldLabel>Mật khẩu mới</FieldLabel>
          <TextInput
            type="password"
            value={next}
            onChange={e => setNext(e.target.value)}
            autoComplete="new-password"
          />
        </div>

        <div>
          <FieldLabel>Xác nhận mật khẩu mới</FieldLabel>
          <TextInput
            type="password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            autoComplete="new-password"
            invalid={!!mismatch}
          />
          {mismatch && (
            <p className="text-red-500 text-[0.75rem] mt-1">Mật khẩu xác nhận không khớp.</p>
          )}
        </div>

        <Feedback feedback={feedback} />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!filled || saving || !!mismatch}
            className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-5 py-2 text-[0.875rem] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {saving ? 'Đang lưu...' : 'Đổi mật khẩu'}
          </button>
        </div>
      </form>
    </section>
  )
}

// ─── Privacy ─────────────────────────────────────────────────────────────────

function PrivacySection({
  me,
  onChange,
}: {
  me: ApiSelf
  onChange: (next: ApiSelf) => void
}) {
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<FormFeedback | null>(null)

  async function toggle() {
    if (saving) return
    setSaving(true)
    setFeedback(null)
    const previous = me.private
    try {
      const updated = await updatePrivacy(!previous)
      onChange(updated)
    } catch (err) {
      setFeedback({ type: 'error', message: pickError(err, 'Không thể cập nhật quyền riêng tư.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Quyền riêng tư"
        description="Kiểm soát ai có thể nhìn thấy bài viết của bạn."
      />
      <div className="px-4 py-4">
        <ToggleRow
          Icon={Lock}
          title="Bảo vệ bài viết của bạn"
          description="Khi bật, chỉ những người theo dõi bạn mới có thể xem bài viết. Người theo dõi mới sẽ cần được bạn phê duyệt."
          checked={me.private}
          onChange={toggle}
          disabled={saving}
        />
        <Feedback feedback={feedback} />
      </div>
    </section>
  )
}

// ─── Display preferences ────────────────────────────────────────────────────

function DisplaySection() {
  const [prefs, setPrefsState] = useState<DisplayPreferences | null>(null)

  useEffect(() => {
    setPrefsState(getDisplayPrefs())
  }, [])

  function update(patch: Partial<DisplayPreferences>) {
    setPrefsState(curr => {
      if (!curr) return curr
      const next = { ...curr, ...patch }
      setDisplayPrefs(next)
      return next
    })
  }

  if (!prefs) return null

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Hiển thị"
        description="Tuỳ chỉnh giao diện và trải nghiệm — áp dụng trên thiết bị này."
      />
      <div className="px-4 py-4 space-y-1">
        <ToggleRow
          Icon={PlayCircle}
          title="Tự động phát video"
          description="Video trong feed sẽ tự phát khi cuộn tới. Tắt để tiết kiệm dữ liệu."
          checked={prefs.autoplayVideos}
          onChange={v => update({ autoplayVideos: v })}
        />
        <ToggleRow
          Icon={Zap}
          title="Giảm chuyển động"
          description="Tắt các hiệu ứng chuyển động và animation. Hữu ích nếu bạn nhạy cảm với chuyển động."
          checked={prefs.reduceMotion}
          onChange={v => update({ reduceMotion: v })}
        />
        <ToggleRow
          Icon={LayoutPanelTop}
          title="Mật độ gọn"
          description="Hiển thị nhiều nội dung hơn trong cùng diện tích bằng cách giảm padding."
          checked={prefs.compactDensity}
          onChange={v => update({ compactDensity: v })}
        />
        <ToggleRow
          Icon={TypeIcon}
          title="Cỡ chữ lớn"
          description="Tăng cỡ chữ gốc, dễ đọc hơn."
          checked={prefs.largeText}
          onChange={v => update({ largeText: v })}
        />
      </div>
    </section>
  )
}

// ─── Notifications preferences ──────────────────────────────────────────────

function NotificationsSection() {
  const [prefs, setPrefsState] = useState<NotificationPreferences | null>(null)
  const [permission, setPermission] = useState<NotificationPermission>('default')

  useEffect(() => {
    setPrefsState(getNotifPrefs())
    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission)
    }
  }, [])

  function update(patch: Partial<NotificationPreferences>) {
    setPrefsState(curr => {
      if (!curr) return curr
      const next = { ...curr, ...patch }
      setNotifPrefs(next)
      return next
    })
  }

  async function toggleDesktop(v: boolean) {
    if (v && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      const p = await Notification.requestPermission()
      setPermission(p)
      if (p !== 'granted') {
        update({ desktopEnabled: false })
        return
      }
    }
    update({ desktopEnabled: v })
  }

  if (!prefs) return null

  const desktopSupported = typeof Notification !== 'undefined'
  const desktopBlocked = desktopSupported && permission === 'denied'

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Thông báo"
        description="Quản lý cách bạn nhận thông báo trên thiết bị này."
      />
      <div className="px-4 py-4 space-y-1">
        <ToggleRow
          Icon={Volume2}
          title="Âm thanh thông báo"
          description="Phát tiếng khi có thông báo hoặc tin nhắn mới."
          checked={prefs.soundEnabled}
          onChange={v => update({ soundEnabled: v })}
        />
        <ToggleRow
          Icon={Monitor}
          title="Thông báo trên màn hình"
          description={
            desktopBlocked
              ? 'Trình duyệt đã chặn thông báo. Mở cài đặt site để cho phép.'
              : 'Hiện thông báo desktop khi có hoạt động mới (cần cấp quyền).'
          }
          checked={prefs.desktopEnabled && permission === 'granted'}
          onChange={toggleDesktop}
          disabled={!desktopSupported || desktopBlocked}
        />
        <ToggleRow
          Icon={Bell}
          title="Chỉ thông báo khi được nhắc"
          description="Chỉ nhận thông báo khi có ai mention bạn — bỏ qua like, follow, repost."
          checked={prefs.mentionsOnly}
          onChange={v => update({ mentionsOnly: v })}
        />
      </div>
    </section>
  )
}

// ─── Session & security ──────────────────────────────────────────────────────

function SessionSection({ me }: { me: ApiSelf }) {
  const router = useRouter()
  const { logout } = useAuth()
  const [confirming, setConfirming] = useState(false)

  function handleSignOutAll() {
    clearStoredTokens()
    clearStoredUser()
    logout()
    router.push('/login')
  }

  const joinedDate = new Date(me.date_joined).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Phiên & bảo mật"
        description="Thông tin phiên hiện tại và đăng xuất khỏi mọi thiết bị."
      />
      <div className="px-4 py-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InfoCard Icon={ShieldCheck} label="Người dùng" value={`@${me.username}`} />
          <InfoCard Icon={Info} label="Tham gia" value={joinedDate} />
        </div>

        <div className="border border-border rounded-lg p-3">
          <div className="flex items-start gap-3">
            <Shield size={20} className="text-twitter-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-text-primary font-bold text-[0.9375rem]">
                Đăng xuất khỏi mọi thiết bị
              </div>
              <p className="text-text-secondary text-[0.8125rem] mt-1 leading-snug">
                Xoá phiên đăng nhập trên thiết bị này. Bạn sẽ cần đăng nhập lại trên các thiết bị khác khi token hiện tại hết hạn.
              </p>
            </div>
          </div>

          {confirming ? (
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setConfirming(false)}
                className="px-4 py-1.5 rounded-full border border-border text-sm font-bold hover:bg-surface transition-colors cursor-pointer"
              >
                Huỷ
              </button>
              <button
                onClick={handleSignOutAll}
                className="px-4 py-1.5 rounded-full bg-red-500 hover:bg-red-600 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Xác nhận đăng xuất
              </button>
            </div>
          ) : (
            <div className="mt-3 flex justify-end">
              <button
                onClick={() => setConfirming(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-red-500/50 text-red-500 hover:bg-red-500/10 text-sm font-bold transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                Đăng xuất tất cả
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function InfoCard({
  Icon,
  label,
  value,
}: {
  Icon: typeof ShieldCheck
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 border border-border rounded-lg p-3">
      <Icon size={18} className="text-text-secondary shrink-0 mt-0.5" />
      <div className="min-w-0">
        <div className="text-text-secondary text-xs uppercase tracking-wide font-bold">
          {label}
        </div>
        <div className="text-text-primary text-[0.9375rem] mt-0.5 truncate">{value}</div>
      </div>
    </div>
  )
}

// ─── Danger zone ─────────────────────────────────────────────────────────────

function DangerZoneSection() {
  return (
    <section className="border-t border-border mt-2">
      <SectionHeader
        title="Vùng nguy hiểm"
        description="Các hành động không thể hoàn tác."
      />
      <div className="px-4 py-4">
        <div className="border border-red-500/30 bg-red-500/5 rounded-lg p-3">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-red-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-text-primary font-bold text-[0.9375rem]">
                Xoá tài khoản
              </div>
              <p className="text-text-secondary text-[0.8125rem] mt-1 leading-snug">
                Tính năng xoá tài khoản đang được phát triển. Nếu bạn muốn xoá tài khoản ngay, vui lòng liên hệ admin.
              </p>
            </div>
            <button
              disabled
              className="shrink-0 px-4 py-1.5 rounded-full border border-red-500/30 text-red-500/60 text-sm font-bold cursor-not-allowed"
              title="Sắp ra mắt"
            >
              Sắp có
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── About ───────────────────────────────────────────────────────────────────

function AboutSection() {
  return (
    <section className="border-t border-border mt-2 mb-8">
      <SectionHeader
        title="Giới thiệu"
        description="Thông tin về ứng dụng và liên kết hữu ích."
      />
      <div className="px-4 py-4 space-y-2 text-[0.9375rem]">
        <Row label="Tên ứng dụng" value="The Judgement" />
        <Row label="Phiên bản" value="0.1.0 (dev)" />
        <div className="flex flex-wrap gap-x-4 gap-y-2 pt-3 text-twitter-500 text-sm font-semibold">
          <a href="#" className="hover:underline cursor-pointer">Điều khoản dịch vụ</a>
          <a href="#" className="hover:underline cursor-pointer">Chính sách bảo mật</a>
          <a href="#" className="hover:underline cursor-pointer">Hỗ trợ</a>
        </div>
      </div>
    </section>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border last:border-b-0">
      <span className="text-text-secondary text-[0.8125rem]">{label}</span>
      <span className="text-text-primary">{value}</span>
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const [me, setMe] = useState<ApiSelf | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (isLoading) return
    if (!user) {
      router.replace('/login')
      return
    }

    let cancelled = false

    getMe()
      .then(data => {
        if (!cancelled) setMe(data)
      })
      .catch(err => {
        if (!cancelled) setLoadError(pickError(err, 'Không thể tải cài đặt.'))
      })

    return () => {
      cancelled = true
    }
  }, [isLoading, user, router])

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
        <div className="flex items-center gap-6 px-2 py-1.5 min-h-[53px]">
          <button
            onClick={() => router.back()}
            aria-label="Quay lại"
            className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <h1 className="text-[1.125rem] font-black text-text-primary leading-tight">
            Cài đặt và quyền riêng tư
          </h1>
        </div>
      </div>

      {loadError ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <p className="text-text-secondary text-[0.9375rem]">{loadError}</p>
        </div>
      ) : !me ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <ProfilePhotosSection me={me} onChange={setMe} />
          <AccountSection me={me} onChange={setMe} />
          <PasswordSection />
          <PrivacySection me={me} onChange={setMe} />
          <DisplaySection />
          <NotificationsSection />
          <SessionSection me={me} />
          <DangerZoneSection />
          <AboutSection />
        </>
      )}
    </div>
  )
}
