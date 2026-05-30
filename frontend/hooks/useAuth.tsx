'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import {
  getStoredTokens,
  setStoredTokens,
  clearStoredTokens,
  getStoredUser,
  setStoredUser,
  clearStoredUser,
  isTokenExpired,
  type StoredUser,
} from '@/lib/auth'
import { getMe, loginUser, refreshAccessToken } from '@/lib/api'

interface AuthContextValue {
  user: StoredUser | null
  isLoading: boolean
  login: (login: string, password: string) => Promise<void>
  logout: () => void
  updateAvatar: (avatarUrl: string) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StoredUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function init() {
      const { access, refresh } = getStoredTokens()

      if (!access && !refresh) {
        setIsLoading(false)
        return
      }

      if (access && !isTokenExpired(access)) {
        const stored = getStoredUser()
        setUser(stored)
        setIsLoading(false)
        if (stored) refreshUserFromServer(stored)
        return
      }

      if (refresh) {
        try {
          const { access: newAccess } = await refreshAccessToken(refresh)
          setStoredTokens(newAccess, refresh)
          const stored = getStoredUser()
          setUser(stored)
          if (stored) refreshUserFromServer(stored)
        } catch {
          clearStoredTokens()
          clearStoredUser()
        }
      } else {
        clearStoredTokens()
        clearStoredUser()
      }

      setIsLoading(false)
    }

    // Refresh user fields (vd: avatar_url, role) từ backend cho session cũ —
    // localStorage có thể thiếu field mới (vd: role). Best-effort, không block UI.
    async function refreshUserFromServer(stored: StoredUser) {
      try {
        const fresh = await getMe()
        if (fresh.avatar_url !== stored.avatar_url || fresh.role !== stored.role) {
          const next: StoredUser = {
            ...stored,
            avatar_url: fresh.avatar_url,
            role: fresh.role,
          }
          setStoredUser(next)
          setUser(next)
        }
      } catch {
        // im lặng — không quan trọng cho luồng auth
      }
    }

    init()
  }, [])

  const login = useCallback(async (loginId: string, password: string) => {
    const data = await loginUser({ login: loginId, password })
    const { access, refresh, ...userData } = data
    setStoredTokens(access, refresh)
    setStoredUser(userData)
    setUser(userData)
  }, [])

  const logout = useCallback(() => {
    clearStoredTokens()
    clearStoredUser()
    setUser(null)
  }, [])

  const updateAvatar = useCallback((avatarUrl: string) => {
    setUser(prev => {
      if (!prev) return prev
      const next = { ...prev, avatar_url: avatarUrl }
      setStoredUser(next)
      return next
    })
  }, [])

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, updateAvatar }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth phải được dùng trong AuthProvider')
  return ctx
}
