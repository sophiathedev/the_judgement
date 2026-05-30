'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  FileText,
  MessageSquare,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { isAdmin } from '@/lib/auth'

const NAV: { href: string; label: string; Icon: typeof LayoutDashboard }[] = [
  { href: '/admin', label: 'Tổng quan', Icon: LayoutDashboard },
  { href: '/admin/users', label: 'Người dùng', Icon: Users },
  { href: '/admin/posts', label: 'Bài viết', Icon: FileText },
  { href: '/admin/comments', label: 'Bình luận', Icon: MessageSquare },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (isLoading) return
    if (!user) {
      router.replace('/login')
      return
    }
    if (!isAdmin(user)) {
      router.replace('/')
    }
  }, [user, isLoading, router])

  if (isLoading || !user || !isAdmin(user)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-text-secondary">
        <span className="text-sm">Đang kiểm tra quyền truy cập…</span>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex bg-background text-text-primary">
      <aside className="hidden md:flex flex-col w-[240px] border-r border-border bg-background sticky top-0 h-screen">
        <div className="px-5 pt-5 pb-3 flex items-center gap-2">
          <ShieldCheck size={22} className="text-twitter-500" />
          <div>
            <div className="font-bold text-[1rem] leading-tight">Quản trị</div>
            <div className="text-text-secondary text-xs">The Judgement</div>
          </div>
        </div>

        <nav className="flex-1 flex flex-col gap-0.5 px-2 mt-2">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-twitter-500/10 text-twitter-500 font-semibold'
                    : 'text-text-primary hover:bg-surface'
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.5 : 1.75} />
                <span className="text-[0.9375rem]">{label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto p-3 border-t border-border">
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:text-text-primary hover:bg-surface rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
            Quay lại trang chính
          </Link>
          <div className="px-3 pt-3 text-xs text-text-secondary truncate">
            @{user.username}{' '}
            <span className="ml-1 inline-block px-1.5 py-0.5 rounded bg-twitter-500/15 text-twitter-500 text-[10px] font-bold uppercase tracking-wide">
              {user.role}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-12 border-b border-border bg-background z-40 flex items-center px-3 gap-3">
        <Link
          href="/"
          aria-label="Quay lại"
          className="p-2 -ml-2 rounded-full hover:bg-surface transition-colors cursor-pointer"
        >
          <ArrowLeft size={18} />
        </Link>
        <div className="flex items-center gap-1.5 font-bold">
          <ShieldCheck size={16} className="text-twitter-500" />
          Quản trị
        </div>
        <div className="ml-auto flex gap-1 overflow-x-auto">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                className={`p-2 rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-twitter-500/15 text-twitter-500'
                    : 'text-text-secondary hover:bg-surface'
                }`}
              >
                <Icon size={18} />
              </Link>
            )
          })}
        </div>
      </div>

      <main className="flex-1 min-w-0 md:pt-0 pt-12">{children}</main>
    </div>
  )
}
