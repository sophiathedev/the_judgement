'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getPost, type ApiPost } from '@/lib/api'
import { toPostCard } from '@/lib/post-utils'
import { PostCard } from '@/components/feed/PostCard'

function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

export default function PostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [post, setPost] = useState<ApiPost | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    setPost(null)
    setError(false)
    getPost(id)
      .then(p => {
        if (!cancelled) setPost(p)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
        <div className="flex items-center gap-3 px-2 py-1.5 min-h-[53px]">
          <button
            onClick={() => router.back()}
            aria-label="Quay lại"
            className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <h1 className="text-[1.25rem] font-black text-text-primary">Bài viết</h1>
        </div>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <h2 className="text-[1.5rem] font-black text-text-primary tracking-tight">
            Không tìm thấy bài viết
          </h2>
          <p className="mt-2 text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
            Bài viết có thể đã bị xoá hoặc không công khai.
          </p>
        </div>
      ) : post === null ? (
        <Spinner />
      ) : (
        <PostCard post={toPostCard(post)} />
      )}
    </div>
  )
}
