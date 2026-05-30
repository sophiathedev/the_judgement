import Link from 'next/link'

export function renderHashtagContent(content: string) {
  const parts = content.split(/(#[a-zA-Z0-9_À-ɏ]+)/g)
  return parts.map((part, i) => {
    if (/^#[a-zA-Z0-9_À-ɏ]+$/.test(part)) {
      const name = part.slice(1).toLowerCase()
      return (
        <Link
          key={i}
          href={`/hashtag/${encodeURIComponent(name)}`}
          onClick={e => e.stopPropagation()}
          className="text-twitter-500 hover:underline"
        >
          {part}
        </Link>
      )
    }
    return part
  })
}
