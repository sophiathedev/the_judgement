'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Logo } from '@/components/navbar/Logo'
import { registerUser } from '@/lib/api'
import { setStoredTokens, setStoredUser } from '@/lib/auth'

interface FieldErrors {
  username?: string[]
  email?: string[]
  password?: string[]
  passwordConfirm?: string[]
}

function EyeIcon({ open }: { open: boolean }) {
  const Comp = open ? Eye : EyeOff
  return <Comp size={20} strokeWidth={1.75} />
}

function SpinnerIcon() {
  return <Loader2 size={20} className="animate-spin" />
}

const USERNAME_RE = /^[a-zA-Z0-9_]+$/

function validateClient(username: string, email: string, password: string, passwordConfirm: string): FieldErrors {
  const errors: FieldErrors = {}

  if (!username) {
    errors.username = ['Vui lòng nhập tên người dùng.']
  } else if (username.length > 50) {
    errors.username = ['Tên người dùng không được vượt quá 50 ký tự.']
  } else if (!USERNAME_RE.test(username)) {
    errors.username = ['Tên người dùng chỉ được chứa chữ cái, số và dấu gạch dưới.']
  }

  if (!email) {
    errors.email = ['Vui lòng nhập email.']
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = ['Địa chỉ email không hợp lệ.']
  }

  if (!password) {
    errors.password = ['Vui lòng nhập mật khẩu.']
  } else if (password.length < 6) {
    errors.password = ['Mật khẩu phải có ít nhất 6 ký tự.']
  } else if (password.length > 64) {
    errors.password = ['Mật khẩu không được vượt quá 64 ký tự.']
  }

  if (!passwordConfirm) {
    errors.passwordConfirm = ['Vui lòng xác nhận mật khẩu.']
  } else if (password && passwordConfirm !== password) {
    errors.passwordConfirm = ['Mật khẩu xác nhận không khớp.']
  }

  return errors
}

export default function RegisterPage() {
  const router = useRouter()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setGeneralError(null)

    const clientErrors = validateClient(username, email, password, passwordConfirm)
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      return
    }
    setFieldErrors({})

    setLoading(true)
    try {
      const data = await registerUser({ username, email, password })
      const { access, refresh, ...userData } = data
      setStoredTokens(access, refresh)
      setStoredUser(userData)
      router.push('/')
    } catch (err: unknown) {
      if (err && typeof err === 'object') {
        const apiErr = err as Record<string, unknown>
        const known: FieldErrors = {}
        let hasField = false

        if (Array.isArray(apiErr.username)) { known.username = apiErr.username as string[]; hasField = true }
        if (Array.isArray(apiErr.email))    { known.email    = apiErr.email    as string[]; hasField = true }
        if (Array.isArray(apiErr.password)) { known.password = apiErr.password as string[]; hasField = true }

        if (hasField) {
          setFieldErrors(known)
        } else {
          const detail = (apiErr.detail as string) ?? (apiErr.non_field_errors as string[])?.join(' ') ?? 'Đã xảy ra lỗi. Vui lòng thử lại.'
          setGeneralError(detail)
        }
      } else {
        setGeneralError('Không thể kết nối đến máy chủ. Vui lòng thử lại.')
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
        Tạo tài khoản
      </h1>

      {generalError && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
          {generalError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor="username" className="text-sm font-medium text-text-secondary">
            Tên người dùng
          </label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="vidu_tenuser"
            className="w-full rounded-xl bg-surface border border-border focus:outline-none focus:ring-1 focus:ring-twitter-500 px-4 py-3 text-text-primary placeholder:text-text-secondary transition-shadow"
          />
          {fieldErrors.username && (
            <p className="text-red-500 text-sm mt-1">{fieldErrors.username[0]}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium text-text-secondary">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="ban@email.com"
            className="w-full rounded-xl bg-surface border border-border focus:outline-none focus:ring-1 focus:ring-twitter-500 px-4 py-3 text-text-primary placeholder:text-text-secondary transition-shadow"
          />
          {fieldErrors.email && (
            <p className="text-red-500 text-sm mt-1">{fieldErrors.email[0]}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-medium text-text-secondary">
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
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
          {fieldErrors.password && (
            <p className="text-red-500 text-sm mt-1">{fieldErrors.password[0]}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="passwordConfirm" className="text-sm font-medium text-text-secondary">
            Xác nhận mật khẩu
          </label>
          <div className="relative">
            <input
              id="passwordConfirm"
              type={showPasswordConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={e => setPasswordConfirm(e.target.value)}
              placeholder="Nhập lại mật khẩu"
              className="w-full rounded-xl bg-surface border border-border focus:outline-none focus:ring-1 focus:ring-twitter-500 px-4 py-3 pr-12 text-text-primary placeholder:text-text-secondary transition-shadow"
            />
            <button
              type="button"
              onClick={() => setShowPasswordConfirm(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary transition-colors cursor-pointer p-1"
              aria-label={showPasswordConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <EyeIcon open={showPasswordConfirm} />
            </button>
          </div>
          {fieldErrors.passwordConfirm && (
            <p className="text-red-500 text-sm mt-1">{fieldErrors.passwordConfirm[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-twitter-500 hover:bg-twitter-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-full py-3 text-[0.9375rem] transition-colors flex items-center justify-center gap-2 cursor-pointer mt-1"
        >
          {loading ? (
            <>
              <SpinnerIcon />
              <span>Đang xử lý...</span>
            </>
          ) : (
            'Đăng ký'
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-text-secondary text-sm">
        Đã có tài khoản?{' '}
        <Link
          href="/login"
          className="text-twitter-500 hover:underline font-medium cursor-pointer"
        >
          Đăng nhập
        </Link>
      </p>
    </div>
  )
}
