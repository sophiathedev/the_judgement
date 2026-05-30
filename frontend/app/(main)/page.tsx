import { FeedClient } from './FeedClient'

// Không SSR fetch: token nằm ở localStorage, server không truy cập được nên liked_by_me
// luôn sai khi user đã đăng nhập. Để FeedClient fetch client-side sau khi auth load xong.
export default function Home() {
  return <FeedClient />
}
