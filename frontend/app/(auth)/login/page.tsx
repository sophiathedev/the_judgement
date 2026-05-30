'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Logo } from '@/components/navbar/Logo'
import { useAuth } from '@/hooks/useAuth'

function EyeIcon({ open }: { open: boolean }) {
  const Comp = open ? Eye : EyeOff
  return <Comp size={20} strokeWidth={1.75} />
}

function SpinnerIcon() {
  return <Loader2 size={20} className="animate-spin" />
}

export default function LoginPage() {
  const router = useRouter()
  const { login } = useAuth()

  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!loginId.trim()) {
      setError('Vui lòng nhập tên người dùng hoặc email.')
      return
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu.')
      return
    }

    setLoading(true)
    try {
      await login(loginId.trim(), password)
      router.push('/')
    } catch (err: unknown) {
      if (err && typeof err === 'object') {
        const apiErr = err as Record<string, unknown>
        const msg =
          (Array.isArray(apiErr.non_field_errors) ? (apiErr.non_field_errors as string[]).join(' ') : null) ??
          (typeof apiErr.detail === 'string' ? apiErr.detail : null) ??
          'Đã xảy ra lỗi. Vui lòng thử lại.'
        setError(msg)
      } else {
        setError('Không thể kết nối đến máy chủ. Vui lòng thử lại.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-[440px] py-10">
      <div className="flex flex-col items-center mb-8">
        <Logo />
      </div>

      <h1 className="text-3xl font-black text-text-primary mb-8 text-center tracking-tight">
        Đăng nhập
      </h1>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor="loginId" className="text-sm font-medium text-text-secondary">
            Tên người dùng hoặc email
          </label>
          <input
            id="loginId"
            type="text"
            autoComplete="username"
            value={loginId}
            onChange={e => setLoginId(e.target.value)}
            placeholder="username hoặc ban@email.com"
            className="w-full rounded-xl bg-surface border border-border focus:outline-none focus:ring-1 focus:ring-twitter-500 px-4 py-3 text-text-primary placeholder:text-text-secondary transition-shadow"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-medium text-text-secondary">
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Mật khẩu của bạn"
              className="w-full rounded-xl bg-surface border border-border focus:outline-none focus:ring-1 focus:ring-twitter-500 px-4 py-3 pr-12 text-text-primary placeholder:text-text-secondary transition-shadow"
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary transition-colors cursor-pointer p-1"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-twitter-500 hover:bg-twitter-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-full py-3 text-[0.9375rem] transition-colors flex items-center justify-center gap-2 cursor-pointer mt-1"
        >
          {loading ? (
            <>
              <SpinnerIcon />
              <span>Đang đăng nhập...</span>
            </>
          ) : (
            'Đăng nhập'
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-text-secondary text-sm">
        Chưa có tài khoản?{' '}
        <Link href="/register" className="text-twitter-500 hover:underline font-medium cursor-pointer">
          Đăng ký
        </Link>
      </p>
    </div>
  )
}
