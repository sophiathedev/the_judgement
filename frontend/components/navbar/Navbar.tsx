'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Home,
  Search,
  Bell,
  Mail,
  Bookmark,
  User,
  FileText,
  CircleEllipsis,
  MoreHorizontal,
  Gavel,
  X,
  Check,
  Globe,
  ChevronDown,
  Image as ImageIcon,
  Smile,
  MapPin,
  Settings,
  HelpCircle,
  Shield,
  Hash,
  FileImage,
  BarChart3,
  PlusCircle,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Logo } from './Logo'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useMessages } from '@/hooks/useMessages'
import { createPost } from '@/lib/api'
import { Avatar } from '@/components/common/Avatar'
import { isAdmin, type StoredUser } from '@/lib/auth'

// ─── Icon helper ──────────────────────────────────────────────────────────────

function NavIcon({
  Icon,
  filled,
  size = 26,
}: {
  Icon: LucideIcon
  filled?: boolean
  size?: number
}) {
  return (
    <Icon
      size={size}
      strokeWidth={filled ? 2.5 : 1.75}
    />
  )
}

// ─── Nav config ───────────────────────────────────────────────────────────────

const NAV_ITEMS: { href: string; label: string; Icon: LucideIcon }[] = [
  { href: '/',              label: 'Trang chủ',  Icon: Home },
  { href: '/explore',       label: 'Khám phá',   Icon: Search },
  { href: '/notifications', label: 'Thông báo',  Icon: Bell },
  { href: '/messages',      label: 'Tin nhắn',   Icon: Mail },
  { href: '/bookmarks',     label: 'Đã lưu',     Icon: Bookmark },
  { href: '/drafts',        label: 'Bản nháp',   Icon: FileText },
  { href: '/profile',       label: 'Hồ sơ',      Icon: User },
]

const MORE_ITEMS: ({ separator: true } | { icon: LucideIcon; label: string; href: string })[] = [
  { icon: Hash,      label: 'Chủ đề',               href: '/topics' },
  { icon: Bookmark,  label: 'Đã lưu',               href: '/bookmarks' },
  { separator: true },
  { icon: Settings,  label: 'Cài đặt & hỗ trợ',     href: '/settings' },
  { icon: HelpCircle,label: 'Trung tâm trợ giúp',   href: '/help' },
  { icon: Shield,    label: 'Điều khoản dịch vụ',   href: '/terms' },
  { icon: Shield,    label: 'Chính sách bảo mật',   href: '/privacy' },
]

// ─── Avatar helper ────────────────────────────────────────────────────────────

function UserAvatar({
  username,
  avatarUrl,
  size = 'md',
}: {
  username: string
  avatarUrl?: string | null
  size?: 'sm' | 'md'
}) {
  const px = size === 'sm' ? 32 : 40
  return <Avatar username={username} avatarUrl={avatarUrl} size={px} />
}

// ─── User Dropdown ────────────────────────────────────────────────────────────

function UserDropdown({ user, onClose, onLogout }: { user: StoredUser; onClose: () => void; onLogout: () => void }) {
  const profileHref = `/users/${encodeURIComponent(user.username)}`

  return (
    <div className="absolute bottom-[calc(100%+8px)] left-0 w-[300px] bg-background rounded-2xl shadow-[0_0_20px_rgba(0,0,0,0.3)] border border-border overflow-hidden z-[60]">
      <div className="px-4 py-3 flex items-center gap-3 hover:bg-surface cursor-pointer transition-colors">
        <UserAvatar username={user.username} avatarUrl={user.avatar_url} />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-text-primary text-sm truncate">{user.username}</div>
          <div className="text-text-secondary text-sm truncate">@{user.username}</div>
        </div>
        <Check size={20} className="text-twitter-500" />
      </div>

      <div className="border-t border-border" />

      <Link
        href={profileHref}
        onClick={onClose}
        className="block px-4 py-3 text-text-primary text-sm hover:bg-surface transition-colors cursor-pointer"
      >
        Xem hồ sơ
      </Link>
      <Link
        href="/settings"
        onClick={onClose}
        className="block px-4 py-3 text-text-primary text-sm hover:bg-surface transition-colors cursor-pointer"
      >
        Cài đặt và quyền riêng tư
      </Link>
      {isAdmin(user) && (
        <Link
          href="/admin"
          onClick={onClose}
          className="flex items-center gap-2 px-4 py-3 text-twitter-500 text-sm hover:bg-surface transition-colors cursor-pointer font-semibold"
        >
          <Shield size={16} />
          Trang quản trị
        </Link>
      )}

      <div className="border-t border-border" />

      <button
        onClick={onLogout}
        className="w-full px-4 py-3 text-left text-text-primary text-sm hover:bg-surface transition-colors cursor-pointer"
      >
        Đăng xuất @{user.username}
      </button>
    </div>
  )
}

// ─── More Dropdown ────────────────────────────────────────────────────────────

function MoreDropdown({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute bottom-[calc(100%+8px)] left-0 w-[280px] bg-background rounded-2xl shadow-[0_0_20px_rgba(0,0,0,0.3)] border border-border overflow-hidden z-[60]">
      {MORE_ITEMS.map((item, i) =>
        'separator' in item ? (
          <div key={i} className="border-t border-border" />
        ) : (
          <Link
            key={item.label}
            href={item.href}
            onClick={onClose}
            className="flex items-center gap-4 px-4 py-3 text-text-primary hover:bg-surface transition-colors cursor-pointer"
          >
            <span className="text-text-secondary shrink-0">
              <item.icon size={22} strokeWidth={1.75} />
            </span>
            <span className="text-[0.95rem]">{item.label}</span>
          </Link>
        )
      )}
    </div>
  )
}

// ─── Compose Modal ────────────────────────────────────────────────────────────

const MAX_CHARS = 2000

function ComposeModal({ onClose, user }: { onClose: () => void; user: StoredUser | null }) {
  const [content,  setContent]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const remaining = MAX_CHARS - content.length
  const isOverLimit = remaining < 0
  const isNearLimit = remaining <= 20 && remaining >= 0
  const showCounter = content.length > 0

  const radius = 10
  const circumference = 2 * Math.PI * radius
  const progress = Math.min(content.length / MAX_CHARS, 1)
  const strokeDashoffset = circumference * (1 - progress)

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = e.target.scrollHeight + 'px'
  }

  async function handleSubmit(isDraft = false) {
    const trimmed = content.trim()
    if (!trimmed || isOverLimit || loading) return

    setLoading(true)
    setError(null)
    try {
      const post = await createPost(trimmed, isDraft)
      if (!isDraft) {
        window.dispatchEvent(new CustomEvent('post-created', { detail: post }))
      }
      onClose()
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

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-start justify-center pt-[5vh]"
      onClick={onClose}
    >
      <div
        className="relative bg-background rounded-2xl w-full max-w-[600px] mx-4 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-1">
          <button
            onClick={onClose}
            className="p-2 -ml-2 rounded-full hover:bg-surface text-text-primary transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X size={20} />
          </button>
          <button
            onClick={() => handleSubmit(true)}
            disabled={!content.trim() || isOverLimit || loading}
            className="text-twitter-500 font-bold text-sm hover:text-twitter-600 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {loading ? '...' : 'Lưu nháp'}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
            {error}
          </div>
        )}

        {/* Body */}
        <div className="flex gap-3 px-4 pb-3">
          {/* Avatar */}
          <div className="mt-1">
            {user
              ? <UserAvatar username={user.username} avatarUrl={user.avatar_url} />
              : <div className="w-10 h-10 rounded-full bg-surface border border-border flex items-center justify-center shrink-0"><span className="text-text-secondary font-bold text-sm">?</span></div>
            }
          </div>

          <div className="flex-1 min-w-0 pt-1">
            {/* Audience selector */}
            <button className="text-twitter-500 text-sm font-bold mb-2 flex items-center gap-1 hover:bg-twitter-500/10 px-3 py-1 rounded-full -ml-3 transition-colors cursor-pointer">
              <Globe size={16} />
              <span>Mọi người</span>
              <ChevronDown size={16} />
            </button>

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleChange}
              placeholder="Phán quyết của bạn là gì?"
              rows={3}
              className="w-full bg-transparent text-text-primary placeholder:text-text-secondary text-xl resize-none outline-none leading-relaxed"
            />

            {/* Reply permission */}
            <button className="text-twitter-500 text-sm font-bold flex items-center gap-2 hover:bg-twitter-500/10 px-3 py-1.5 rounded-full -ml-3 mt-1 mb-4 transition-colors cursor-pointer">
              <Globe size={16} />
              <span>Mọi người có thể trả lời</span>
            </button>

            {/* Divider */}
            <div className="border-t border-border -mx-4" />

            {/* Toolbar */}
            <div className="flex items-center justify-between pt-3">
              <div className="flex items-center gap-0.5 text-twitter-500">
                {[
                  { Icon: ImageIcon, label: 'Thêm ảnh' },
                  { Icon: FileImage, label: 'Thêm GIF' },
                  { Icon: BarChart3, label: 'Tạo bình chọn' },
                  { Icon: Smile,     label: 'Thêm emoji' },
                  { Icon: MapPin,    label: 'Vị trí' },
                ].map(({ Icon, label }) => (
                  <button
                    key={label}
                    aria-label={label}
                    className="p-2 rounded-full hover:bg-twitter-500/10 transition-colors cursor-pointer"
                  >
                    <Icon size={20} />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                {/* Character counter */}
                {showCounter && (
                  <div className="relative flex items-center justify-center w-8 h-8">
                    <svg width="28" height="28" className="-rotate-90">
                      <circle cx="14" cy="14" r={radius} fill="none" stroke="var(--border)" strokeWidth="2" />
                      <circle
                        cx="14" cy="14" r={radius}
                        fill="none"
                        stroke={isOverLimit ? '#f4212e' : isNearLimit ? '#ffd400' : '#1d9bf0'}
                        strokeWidth="2"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        className="transition-all duration-150"
                      />
                    </svg>
                    {remaining <= 20 && (
                      <span className={`absolute text-[10px] font-bold leading-none ${isOverLimit ? 'text-red-500' : 'text-text-secondary'}`}>
                        {remaining}
                      </span>
                    )}
                  </div>
                )}

                {/* Add thread */}
                <button
                  aria-label="Thêm bài viết"
                  className="p-1.5 text-twitter-500 hover:bg-twitter-500/10 rounded-full transition-colors cursor-pointer"
                >
                  <PlusCircle size={20} />
                </button>

                <div className="w-px h-5 bg-border" />

                <button
                  onClick={() => handleSubmit(false)}
                  disabled={!content.trim() || isOverLimit || loading || !user}
                  className="bg-twitter-500 hover:bg-twitter-600 disabled:opacity-50 text-white font-bold rounded-full px-5 py-2 text-sm transition-colors disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? 'Đang gửi...' : 'Phán xét'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Navbar ───────────────────────────────────────────────────────────────────

export function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const { unreadCount: unreadMessages } = useMessages()
  const [composeOpen, setComposeOpen]   = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)

  const userMenuRef = useRef<HTMLDivElement>(null)
  const moreMenuRef = useRef<HTMLDivElement>(null)

  function handleLogout() {
    logout()
    setUserMenuOpen(false)
    router.push('/login')
  }

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="hidden md:flex fixed left-0 top-0 h-full flex-col py-2 z-50 bg-background border-r border-border w-[88px] xl:w-[275px] items-center xl:items-start px-3">
        {/* Logo */}
        <Link
          href="/"
          className="p-3 rounded-full hover:bg-surface transition-colors mb-1 flex items-center cursor-pointer"
          aria-label="Trang chủ"
        >
          <Logo iconOnly />
        </Link>

        {/* Nav items */}
        <nav className="flex flex-col gap-0.5 w-full mt-1">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const actualHref = href === '/profile'
              ? user
                ? `/users/${encodeURIComponent(user.username)}`
                : '/login'
              : href
            const active = href === '/profile'
              ? pathname.startsWith('/users/')
              : pathname === actualHref
            const isNotifs = href === '/notifications'
            const isMessages = href === '/messages'
            const badgeCount = isNotifs ? unreadCount : isMessages ? unreadMessages : 0
            return (
              <Link
                key={href}
                href={actualHref}
                className={`
                  group relative flex items-center gap-5 px-3 py-3 rounded-full
                  transition-colors hover:bg-surface cursor-pointer
                  ${active ? 'font-bold' : 'font-normal'}
                  text-text-primary justify-center xl:justify-start
                `}
              >
                <span className="relative">
                  <NavIcon Icon={Icon} filled={active} />
                  {badgeCount > 0 && (
                    <span className="absolute -top-1 -right-2 inline-flex items-center justify-center min-w-[18px] h-[18px] px-[5px] rounded-full bg-twitter-500 text-white text-[11px] font-bold leading-none tabular-nums border-2 border-background">
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                </span>
                <span className="hidden xl:block text-[1.2rem] leading-none">
                  {label}
                </span>
              </Link>
            )
          })}

          {/* More — with dropdown */}
          <div className="relative" ref={moreMenuRef}>
            <button
              onClick={() => setMoreMenuOpen(v => !v)}
              className="group w-full flex items-center gap-5 px-3 py-3 rounded-full transition-colors hover:bg-surface text-text-primary justify-center xl:justify-start cursor-pointer"
            >
              <CircleEllipsis size={26} strokeWidth={1.75} />
              <span className="hidden xl:block text-[1.2rem] leading-none font-normal">Thêm</span>
            </button>
            {moreMenuOpen && <MoreDropdown onClose={() => setMoreMenuOpen(false)} />}
          </div>
        </nav>

        {/* Judge (post) button */}
        <button
          onClick={() => setComposeOpen(true)}
          className="
            mt-4
            flex items-center justify-center gap-2
            bg-twitter-500 hover:bg-twitter-600
            text-white font-bold
            transition-colors cursor-pointer
            rounded-full
            w-[52px] h-[52px]
            xl:w-full xl:h-auto xl:py-3.5 xl:px-6 xl:text-base
          "
          aria-label="Viết phán quyết"
        >
          <Gavel size={20} />
          <span className="hidden xl:block">Phán xét</span>
        </button>

        {/* Auth area */}
        <div className="mt-auto mb-3 w-full">
          {user ? (
            /* User card */
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-3 w-full px-3 py-3 rounded-full hover:bg-surface transition-colors cursor-pointer justify-center xl:justify-start"
              >
                <UserAvatar username={user.username} avatarUrl={user.avatar_url} />
                <div className="hidden xl:flex flex-1 min-w-0 flex-col text-left">
                  <span className="font-bold text-text-primary text-sm truncate">{user.username}</span>
                  <span className="text-text-secondary text-sm truncate">@{user.username}</span>
                </div>
                <span className="hidden xl:block ml-auto text-text-secondary">
                  <MoreHorizontal size={20} />
                </span>
              </button>
              {userMenuOpen && (
                <UserDropdown
                  user={user}
                  onClose={() => setUserMenuOpen(false)}
                  onLogout={handleLogout}
                />
              )}
            </div>
          ) : (
            /* Guest buttons */
            <div className="flex flex-col gap-2">
              <Link
                href="/register"
                className="
                  flex items-center justify-center
                  bg-twitter-500 hover:bg-twitter-600
                  text-white font-bold text-[0.9375rem]
                  rounded-full transition-colors cursor-pointer
                  xl:w-full xl:py-3 xl:px-6
                  w-[52px] h-[52px]
                "
                aria-label="Đăng ký"
              >
                <span className="hidden xl:block">Đăng ký</span>
                <span className="xl:hidden text-lg font-black">+</span>
              </Link>
              <Link
                href="/login"
                className="
                  hidden xl:flex items-center justify-center
                  border border-border hover:bg-surface
                  text-text-primary font-bold text-[0.9375rem]
                  rounded-full py-3 px-6 transition-colors cursor-pointer w-full
                "
              >
                Đăng nhập
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* ── Mobile bottom nav ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-background border-t border-border flex items-center justify-around px-2 z-50">
        {NAV_ITEMS.slice(0, 5).map(({ href, label, Icon }) => {
          const actualHref = href === '/profile'
            ? user
              ? `/users/${encodeURIComponent(user.username)}`
              : '/login'
            : href
          const active = href === '/profile'
            ? pathname.startsWith('/users/')
            : pathname === actualHref
          const badgeCount =
            href === '/notifications' ? unreadCount : href === '/messages' ? unreadMessages : 0
          return (
            <Link
              key={href}
              href={actualHref}
              aria-label={label}
              className={`relative p-2 rounded-full transition-colors hover:bg-surface cursor-pointer ${active ? 'text-text-primary' : 'text-text-secondary'}`}
            >
              <NavIcon Icon={Icon} filled={active} />
              {badgeCount > 0 && (
                <span className="absolute top-0.5 right-0.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-[4px] rounded-full bg-twitter-500 text-white text-[10px] font-bold leading-none tabular-nums border-2 border-background">
                  {badgeCount > 99 ? '99+' : badgeCount}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* ── Mobile FAB (Judge button) ── */}
      <button
        onClick={() => setComposeOpen(true)}
        className="
          md:hidden
          fixed bottom-[72px] right-4 z-50
          w-14 h-14 rounded-full
          bg-twitter-500 hover:bg-twitter-600
          text-white shadow-lg
          flex items-center justify-center
          transition-colors cursor-pointer
        "
        aria-label="Viết phán quyết"
      >
        <Gavel size={22} />
      </button>

      {/* ── Compose modal ── */}
      {composeOpen && <ComposeModal onClose={() => setComposeOpen(false)} user={user} />}
    </>
  )
}
