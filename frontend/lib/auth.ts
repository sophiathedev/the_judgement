export type UserRole = 'user' | 'admin' | 'superuser'

export interface StoredUser {
  id: number
  username: string
  email: string
  date_joined: string
  avatar_url?: string | null
  role?: UserRole
}

export function isAdmin(user: StoredUser | null | undefined): boolean {
  return user?.role === 'admin' || user?.role === 'superuser'
}

export function isSuperuser(user: StoredUser | null | undefined): boolean {
  return user?.role === 'superuser'
}

function isBrowser() {
  return typeof window !== 'undefined'
}

export function getStoredTokens() {
  if (!isBrowser()) return { access: null, refresh: null }
  return {
    access: localStorage.getItem('access'),
    refresh: localStorage.getItem('refresh'),
  }
}

export function setStoredTokens(access: string, refresh: string) {
  localStorage.setItem('access', access)
  localStorage.setItem('refresh', refresh)
}

export function clearStoredTokens() {
  localStorage.removeItem('access')
  localStorage.removeItem('refresh')
}

export function getStoredUser(): StoredUser | null {
  if (!isBrowser()) return null
  const raw = localStorage.getItem('user')
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredUser
  } catch {
    return null
  }
}

export function setStoredUser(user: StoredUser) {
  localStorage.setItem('user', JSON.stringify(user))
}

export function clearStoredUser() {
  localStorage.removeItem('user')
}

export function isTokenExpired(token: string): boolean {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64)) as { exp?: number }
    if (!payload.exp) return false
    // 10s buffer trước khi hết hạn thật
    return Date.now() >= (payload.exp - 10) * 1000
  } catch {
    return true
  }
}
