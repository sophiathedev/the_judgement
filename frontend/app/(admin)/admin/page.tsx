'use client'

import { useEffect, useState } from 'react'
import { Users, FileText, MessageSquare, ShieldAlert, TrendingUp } from 'lucide-react'
import { getAdminStats, type AdminDashboardStats } from '@/lib/api'

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getAdminStats()
      .then(s => {
        if (!cancelled) setStats(s)
      })
      .catch(() => {
        if (!cancelled) setError('Không tải được số liệu.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6">
      <header className="mb-6">
        <h1 className="text-[1.5rem] font-bold">Tổng quan</h1>
        <p className="text-text-secondary text-sm mt-1">
          Số liệu hệ thống tại thời điểm hiện tại.
        </p>
      </header>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {error}
        </div>
      )}

      <section className="mb-8">
        <h2 className="text-text-secondary text-xs uppercase tracking-wide font-bold mb-3">
          Người dùng
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            Icon={Users}
            label="Tổng số"
            value={stats?.users.total}
            loading={loading}
          />
          <StatCard
            Icon={ShieldAlert}
            label="Đang bị khoá"
            value={stats?.users.banned}
            loading={loading}
            tone="warn"
          />
          <StatCard
            Icon={ShieldAlert}
            label="Admin/Superuser"
            value={stats?.users.admin}
            loading={loading}
          />
          <StatCard
            Icon={TrendingUp}
            label="Đăng ký hôm nay"
            value={stats?.users.new_today}
            loading={loading}
            tone="ok"
          />
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-text-secondary text-xs uppercase tracking-wide font-bold mb-3">
          Bài viết
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard
            Icon={FileText}
            label="Đang hiển thị"
            value={stats?.posts.total}
            loading={loading}
          />
          <StatCard
            Icon={FileText}
            label="Đã xoá/ẩn"
            value={stats?.posts.deleted}
            loading={loading}
            tone="warn"
          />
          <StatCard
            Icon={TrendingUp}
            label="Đăng hôm nay"
            value={stats?.posts.new_today}
            loading={loading}
            tone="ok"
          />
        </div>
      </section>

      <section>
        <h2 className="text-text-secondary text-xs uppercase tracking-wide font-bold mb-3">
          Bình luận
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard
            Icon={MessageSquare}
            label="Đang hiển thị"
            value={stats?.comments.total}
            loading={loading}
          />
          <StatCard
            Icon={MessageSquare}
            label="Đã xoá"
            value={stats?.comments.deleted}
            loading={loading}
            tone="warn"
          />
          <StatCard
            Icon={TrendingUp}
            label="Mới hôm nay"
            value={stats?.comments.new_today}
            loading={loading}
            tone="ok"
          />
        </div>
      </section>
    </div>
  )
}

function StatCard({
  Icon,
  label,
  value,
  loading,
  tone,
}: {
  Icon: typeof Users
  label: string
  value: number | undefined
  loading: boolean
  tone?: 'ok' | 'warn'
}) {
  const toneClass =
    tone === 'warn'
      ? 'text-yellow-500'
      : tone === 'ok'
      ? 'text-green-500'
      : 'text-twitter-500'

  return (
    <div className="bg-surface border border-border rounded-xl p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-text-secondary text-xs">
        <Icon size={14} className={toneClass} />
        <span>{label}</span>
      </div>
      <div className="text-2xl font-bold tabular-nums">
        {loading ? <span className="text-text-secondary text-base">…</span> : (value ?? 0).toLocaleString('vi-VN')}
      </div>
    </div>
  )
}
