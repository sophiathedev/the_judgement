import Link from 'next/link'
import type { ApiHashtag } from '@/lib/api'

interface Props {
  hashtag: ApiHashtag
}

export function HashtagResultCard({ hashtag }: Props) {
  return (
    <Link
      href={`/hashtag/${encodeURIComponent(hashtag.name)}`}
      className="flex items-start justify-between gap-2 px-4 py-3 hover:bg-[color-mix(in_srgb,var(--border)_40%,transparent)] transition-colors cursor-pointer"
    >
      <div className="min-w-0">
        <p className="text-text-secondary text-[0.8125rem] leading-[1.25]">Hashtag</p>
        <p className="text-text-primary font-bold text-[0.9375rem] mt-0.5 truncate">
          #{hashtag.name}
        </p>
        {typeof hashtag.posts_count === 'number' && (
          <p className="text-text-secondary text-[0.8125rem] mt-0.5">
            {hashtag.posts_count.toLocaleString('vi-VN')} bài viết
          </p>
        )}
      </div>
    </Link>
  )
}
