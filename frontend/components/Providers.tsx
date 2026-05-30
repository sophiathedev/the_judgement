'use client'

import { Toaster } from 'sonner'
import { useEffect } from 'react'
import { AuthProvider } from '@/hooks/useAuth'
import { NotificationsProvider } from '@/hooks/useNotifications'
import { MessagesProvider } from '@/hooks/useMessages'
import { bootstrapPreferences } from '@/lib/preferences'
import type { ReactNode } from 'react'

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    bootstrapPreferences()
  }, [])

  return (
    <AuthProvider>
      <NotificationsProvider>
        <MessagesProvider>
          {children}
          <Toaster
            position="top-right"
            theme="dark"
            offset={20}
            gap={12}
            toastOptions={{
              unstyled: true,
              classNames: { toast: 'w-full' },
            }}
          />
        </MessagesProvider>
      </NotificationsProvider>
    </AuthProvider>
  )
}
