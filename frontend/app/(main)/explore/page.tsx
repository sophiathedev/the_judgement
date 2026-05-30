'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  EXPLORE_TABS,
  ExploreSearchHeader,
  type TabKey,
} from '@/components/explore/ExploreSearchHeader'
import { ExploreTabContent } from '@/components/explore/ExploreTabContent'

function ExploreInner() {
  const sp = useSearchParams()
  const router = useRouter()
  const q = sp.get('q') ?? ''
  const tabParam = sp.get('tab')
  const tab: TabKey = EXPLORE_TABS.some(t => t.key === tabParam)
    ? (tabParam as TabKey)
    : 'top'

  const [draft, setDraft] = useState(q)
  useEffect(() => {
    setDraft(q)
  }, [q])

  useEffect(() => {
    if (draft === q) return
    const t = setTimeout(() => {
      const next = new URLSearchParams(sp.toString())
      if (draft) next.set('q', draft)
      else next.delete('q')
      router.replace(`/explore?${next.toString()}`, { scroll: false })
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  function setTab(k: TabKey) {
    const next = new URLSearchParams(sp.toString())
    next.set('tab', k)
    router.replace(`/explore?${next.toString()}`, { scroll: false })
  }

  return (
    <div className="flex flex-col">
      <ExploreSearchHeader value={draft} onChange={setDraft} tab={tab} onTabChange={setTab} />
      <ExploreTabContent q={q} tab={tab} onTabChange={setTab} />
    </div>
  )
}

export default function ExplorePage() {
  return (
    <Suspense fallback={null}>
      <ExploreInner />
    </Suspense>
  )
}
