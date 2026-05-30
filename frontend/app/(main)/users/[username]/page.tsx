'use client'

import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Calendar } from 'lucide-react'
import { PostCard, type Post } from '@/components/feed/PostCard'
import { FollowButton } from '@/components/profile/FollowButton'
import { FollowListDialog, type FollowListKind } from '@/components/profile/FollowListDialog'
import { ProfileAvatar } from '@/components/profile/ProfileAvatar'
import { ProfileCover } from '@/components/profile/ProfileCover'
import { getUserProfile, listPostsByUser, type ApiUserProfile } from '@/lib/api'
import { toPostCard } from '@/lib/post-utils'
import { useAuth } from '@/hooks/useAuth'

interface ProfileState {
  username: string
  profile: ApiUserProfile | null
  posts: Post[]
  notFound: boolean
}

function formatJoinedDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('vi-VN', {
    month: 'long',
    year: 'numeric',
  })
}

function ProfileSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-[200px] bg-surface" />
      <div className="px-4 pb-4">
        <div className="-mt-[68px] w-[136px] h-[136px] rounded-full bg-border border-4 border-background" />
        <div className="mt-4 h-6 w-40 bg-border rounded-full" />
        <div className="mt-2 h-4 w-28 bg-border rounded-full" />
        <div className="mt-5 h-4 w-48 bg-border rounded-full" />
      </div>
    </div>
  )
}

function NotFoundProfile({ username }: { username: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
      <h2 className="text-[1.5rem] font-black text-text-primary tracking-tight">Hồ sơ này không tồn tại</h2>
      <p className="mt-2 text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
        Không tìm thấy người dùng @{username}. Tài khoản có thể đã bị xoá hoặc tên người dùng không chính xác.
      </p>
    </div>
  )
}

export default function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const router = useRouter()
  const { username } = use(params)
  const { user: currentUser, isLoading: authLoading } = useAuth()
  const [state, setState] = useState<ProfileState | null>(null)
  const [followDialog, setFollowDialog] = useState<FollowListKind | null>(null)

  useEffect(() => {
    if (authLoading) return

    let cancelled = false

    Promise.all([
      getUserProfile(username),
      listPostsByUser(username),
    ])
      .then(([profileData, postsData]) => {
        if (cancelled) return
        setState({
          username,
          profile: profileData,
          posts: postsData.map(toPostCard),
          notFound: false,
        })
      })
      .catch(() => {
        if (cancelled) return
        setState({
          username,
          profile: null,
          posts: [],
          notFound: true,
        })
      })

    return () => {
      cancelled = true
    }
  }, [username, authLoading, currentUser?.id])

  function handleFollowChange(next: { following: boolean; followersCount: number }) {
    setState(prev => {
      if (!prev?.profile) return prev
      return {
        ...prev,
        profile: {
          ...prev.profile,
          followed_by_me: next.following,
          followers_count: next.followersCount,
        },
      }
    })
  }

  const loading = state?.username !== username
  const profile = loading ? null : state.profile
  const posts = loading ? [] : state.posts
  const notFound = !loading && state.notFound
  const displayUsername = profile?.username ?? username
  const joinedDate = profile ? formatJoinedDate(profile.date_joined) : ''

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 bg-background/85 backdrop-blur-md border-b border-border">
        <div className="flex items-center gap-6 px-2 py-1.5 min-h-[53px]">
          <button
            onClick={() => router.back()}
            aria-label="Quay lại"
            className="p-2 rounded-full text-text-primary hover:bg-surface transition-colors cursor-pointer"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[1.125rem] font-black text-text-primary leading-tight truncate">
              {displayUsername}
            </h1>
            <p className="text-text-secondary text-[0.8125rem] mt-0.5">
              {loading ? 'Đang tải...' : `${profile?.posts_count ?? 0} bài viết`}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <ProfileSkeleton />
      ) : notFound || !profile ? (
        <NotFoundProfile username={username} />
      ) : (
        <>
          <section className="border-b border-border">
            <ProfileCover
              coverUrl={profile.cover_url}
              editable={profile.is_self}
              onUpdated={url =>
                setState(prev =>
                  prev?.profile
                    ? { ...prev, profile: { ...prev.profile, cover_url: url } }
                    : prev,
                )
              }
            />
            <div className="px-4 pb-4">
              <div className="flex justify-between gap-4">
                <ProfileAvatar
                  username={profile.username}
                  avatarUrl={profile.avatar_url}
                  editable={profile.is_self}
                  onUpdated={url =>
                    setState(prev =>
                      prev?.profile
                        ? { ...prev, profile: { ...prev.profile, avatar_url: url } }
                        : prev,
                    )
                  }
                />
                <div className="pt-3">
                  {currentUser && !profile.is_self && (
                    <FollowButton
                      username={profile.username}
                      initialFollowing={profile.followed_by_me}
                      onChange={handleFollowChange}
                    />
                  )}
                </div>
              </div>

              <div className="mt-4">
                <h2 className="text-[1.3125rem] font-black text-text-primary leading-tight break-words">
                  {profile.username}
                </h2>
                <p className="text-text-secondary text-[0.9375rem]">@{profile.username}</p>
              </div>

              {joinedDate && (
                <div className="mt-4 flex items-center gap-1.5 text-text-secondary text-[0.9375rem]">
                  <Calendar size={18} strokeWidth={1.75} />
                  <span>Tham gia {joinedDate}</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-text-secondary">
                <button
                  type="button"
                  onClick={() => setFollowDialog('following')}
                  className="hover:underline cursor-pointer"
                >
                  <span className="font-bold text-text-primary">
                    {profile.following_count.toLocaleString('vi-VN')}
                  </span>{' '}
                  Đang theo dõi
                </button>
                <button
                  type="button"
                  onClick={() => setFollowDialog('followers')}
                  className="hover:underline cursor-pointer"
                >
                  <span className="font-bold text-text-primary">
                    {profile.followers_count.toLocaleString('vi-VN')}
                  </span>{' '}
                  Người theo dõi
                </button>
                <span>
                  <span className="font-bold text-text-primary">
                    {profile.posts_count.toLocaleString('vi-VN')}
                  </span>{' '}
                  bài viết
                </span>
              </div>
            </div>

            <div className="flex border-t border-border">
              <button className="relative flex-1 py-[17px] text-[0.875rem] font-bold text-text-primary hover:bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] transition-colors cursor-pointer">
                Bài viết
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] w-14 rounded-full bg-twitter-500" />
              </button>
            </div>
          </section>

          {followDialog && profile && (
            <FollowListDialog
              username={profile.username}
              kind={followDialog}
              onClose={() => setFollowDialog(null)}
            />
          )}

          {posts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
              <h2 className="text-[1.5rem] font-black text-text-primary tracking-tight">Chưa có bài viết</h2>
              <p className="mt-2 text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
                Khi @{profile.username} đăng bài, chúng sẽ xuất hiện tại đây.
              </p>
            </div>
          ) : (
            posts.map((post, i) => (
              <PostCard key={post.id} post={post} delay={i * 40} />
            ))
          )}
        </>
      )}
    </div>
  )
}
