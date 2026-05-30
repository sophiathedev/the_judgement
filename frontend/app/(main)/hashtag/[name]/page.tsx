'use client'

import { use, useState, useEffect } from 'react'
import { PostCard, type Post } from '@/components/feed/PostCard'
import { listPostsByHashtag } from '@/lib/api'
import { toPostCard } from '@/lib/post-utils'

interface HashtagState {
  name: string
  posts: Post[]
}

export default function HashtagPage({
  params,
}: {
  params: Promise<{ name: string }>
}) {
  const { name } = use(params)
  const [state, setState] = useState<HashtagState | null>(null)
  const loading = state?.name !== name
  const posts = loading ? [] : state.posts

  useEffect(() => {
    let cancelled = false

    listPostsByHashtag(name)
      .then(data => {
        if (!cancelled) setState({ name, posts: data.map(toPostCard) })
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [name])

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md px-4 py-3 border-b border-border">
        <h1 className="text-[1.25rem] font-black text-text-primary leading-tight">
          #{name}
        </h1>
        <p className="text-text-secondary text-[0.8125rem] mt-0.5">
          {loading ? 'Đang tải...' : `${posts.length} bài viết`}
        </p>
      </div>

      {/* Feed */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-twitter-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <p className="text-text-secondary text-[0.9375rem]">
            Chưa có bài viết nào với #{name}
          </p>
        </div>
      ) : (
        posts.map((post, i) => (
          <PostCard key={post.id} post={post} delay={i * 40} />
        ))
      )}
    </div>
  )
}
