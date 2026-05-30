'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft, Search } from 'lucide-react'

export const EXPLORE_TABS = [
  { key: 'top', label: 'Cho bạn' },
  { key: 'posts', label: 'Bài viết' },
  { key: 'users', label: 'Người dùng' },
  { key: 'hashtags', label: 'Hashtag' },
] as const

export type TabKey = (typeof EXPLORE_TABS)[number]['key']

function SearchIconBox({ focused }: { focused: boolean }) {
  return (
    <div
      className={`absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
        focused ? 'text-twitter-500' : 'text-text-secondary'
      }`}
    >
      <Search size={18} strokeWidth={2} />
    </div>
  )
}

interface Props {
  value: string
  onChange: (v: string) => void
  tab: TabKey
  onTabChange: (k: TabKey) => void
}

import { useState } from 'react'

export function ExploreSearchHeader({ value, onChange, tab, onTabChange }: Props) {
  const router = useRouter()
  const [focused, setFocused] = useState(false)

  return (
    <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
      <div className="flex items-center gap-3 px-2 py-1.5 min-h-[53px]">
        <button
          onClick={() => router.back()}
          aria-label="Quay lại"
          className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <div className="relative flex-1">
          <SearchIconBox focused={focused} />
          <input
            type="text"
            value={value}
            onChange={e => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Tìm kiếm trên The Judgement"
            autoFocus={value === ''}
            className={`
              w-full rounded-full py-2.5 pl-12 pr-5 text-[0.9375rem]
              text-text-primary placeholder:text-text-secondary
              outline-none transition-all cursor-text
              ${
                focused
                  ? 'bg-background ring-1 ring-twitter-500 shadow-[0_0_0_1px_#1d9bf0]'
                  : 'bg-surface hover:bg-surface/80'
              }
            `}
          />
        </div>
      </div>

      <div className="flex border-t border-border">
        {EXPLORE_TABS.map(t => {
          const active = t.key === tab
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onTabChange(t.key)}
              className={`relative flex-1 py-4 text-[0.9375rem] font-bold transition-colors cursor-pointer hover:bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] ${
                active ? 'text-text-primary' : 'text-text-secondary'
              }`}
            >
              {t.label}
              {active && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] w-14 rounded-full bg-twitter-500" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
