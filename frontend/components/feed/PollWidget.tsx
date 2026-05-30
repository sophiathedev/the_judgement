'use client'

import { useState, useRef } from 'react'
import { Check } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { votePoll } from '@/lib/api'
import { usePollCountdown } from '@/hooks/usePollCountdown'
import type { PollCard, PollOptionCard } from '@/lib/post-utils'

interface Props {
  poll: PollCard
  postUserId: number
}

export function PollWidget({ poll: initial, postUserId }: Props) {
  const { user } = useAuth()
  const [poll, setPoll] = useState<PollCard>(initial)
  const pendingRef = useRef(false)
  const { label: countdownLabel, closed: liveClosed } = usePollCountdown(poll.closesAt)

  // closed thực tế = field từ server HOẶC countdown đã hết
  const closed = poll.closed || liveClosed
  const isAuthor = user?.id === postUserId
  const hasVoted = poll.myVoteOptionId !== null
  const showResults = hasVoted || closed
  const canVote = !!user && !isAuthor && !hasVoted && !closed

  async function handleVote(optionId: number) {
    if (!canVote || pendingRef.current) return
    pendingRef.current = true

    // Optimistic: chuyển sang results mode ngay
    const optimistic: PollCard = {
      ...poll,
      myVoteOptionId: optionId,
      canVote: false,
      totalVotes: poll.totalVotes + 1,
      options: poll.options.map(o => {
        const current = o.votesCount ?? 0
        const next = o.id === optionId ? current + 1 : current
        return { ...o, votesCount: next }
      }),
    }
    // Recompute percentage
    optimistic.options = optimistic.options.map(o => ({
      ...o,
      percentage:
        optimistic.totalVotes > 0
          ? Math.round((o.votesCount! / optimistic.totalVotes) * 1000) / 10
          : 0,
    }))
    setPoll(optimistic)

    try {
      const res = await votePoll(poll.id, optionId)
      setPoll({
        id: res.id,
        closesAt: res.closes_at,
        totalVotes: res.total_votes,
        closed: res.closed,
        myVoteOptionId: res.my_vote_option_id,
        canVote: res.can_vote,
        options: res.options.map(o => ({
          id: o.id,
          position: o.position,
          body: o.body,
          votesCount: o.votes_count,
          percentage: o.percentage,
        })),
      })
    } catch {
      // Rollback
      setPoll(initial)
    } finally {
      pendingRef.current = false
    }
  }

  // Tìm option thắng (max votes) khi đã đóng — để highlight
  const winningId = closed && showResults ? findWinner(poll.options) : null

  return (
    <div className="mt-3 flex flex-col gap-2">
      {poll.options.map(opt => {
        if (showResults) {
          const pct = opt.percentage ?? 0
          const isMyVote = opt.id === poll.myVoteOptionId
          const isWinner = opt.id === winningId

          return (
            <div
              key={opt.id}
              className="relative overflow-hidden rounded-lg border border-border bg-surface"
            >
              {/* Bar nền */}
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                  isWinner
                    ? 'bg-twitter-500/25'
                    : isMyVote
                      ? 'bg-twitter-500/15'
                      : 'bg-border/60'
                }`}
                style={{ width: `${Math.max(pct, 2)}%` }}
              />
              <div className="relative flex items-center justify-between px-3 py-2 text-[0.9375rem]">
                <span
                  className={`flex items-center gap-1.5 ${
                    isMyVote || isWinner ? 'font-bold text-text-primary' : 'text-text-primary'
                  }`}
                >
                  {opt.body}
                  {isMyVote && (
                    <Check size={14} strokeWidth={2.5} className="text-twitter-500" />
                  )}
                </span>
                <span className="tabular-nums text-text-secondary text-[0.8125rem] font-semibold">
                  {pct.toFixed(1).replace(/\.0$/, '')}%
                </span>
              </div>
            </div>
          )
        }

        // Vote mode hoặc preview mode (anonymous/author)
        const clickable = canVote
        return (
          <button
            key={opt.id}
            type="button"
            onClick={e => {
              e.stopPropagation()
              if (clickable) handleVote(opt.id)
            }}
            disabled={!clickable}
            className={`
              w-full text-center px-4 py-2 rounded-full border text-[0.9375rem] font-semibold transition-colors
              ${clickable
                ? 'border-twitter-500 text-twitter-500 hover:bg-twitter-500/10 cursor-pointer'
                : 'border-border text-text-secondary cursor-not-allowed'}
            `}
          >
            {opt.body}
          </button>
        )
      })}

      {/* Footer info */}
      <div className="flex items-center gap-2 text-[0.8125rem] text-text-secondary mt-1">
        {showResults && (
          <>
            <span className="tabular-nums">{poll.totalVotes} phiếu</span>
            <span>·</span>
          </>
        )}
        <span>{countdownLabel}</span>
        {!user && !closed && (
          <>
            <span>·</span>
            <span>Đăng nhập để bình chọn</span>
          </>
        )}
        {isAuthor && !closed && !showResults && (
          <>
            <span>·</span>
            <span>Đây là bình chọn của bạn</span>
          </>
        )}
      </div>
    </div>
  )
}

function findWinner(options: PollOptionCard[]): number | null {
  let max = -1
  let winner: number | null = null
  let tie = false

  for (const o of options) {
    const c = o.votesCount ?? 0
    if (c > max) {
      max = c
      winner = o.id
      tie = false
    } else if (c === max) {
      tie = true
    }
  }
  return tie || max === 0 ? null : winner
}
