'use client'

import { Plus, X } from 'lucide-react'
import type { PollDraft } from '@/lib/api'

const DURATIONS = [
  { label: '1 giờ',  seconds: 3600 },
  { label: '6 giờ',  seconds: 21600 },
  { label: '1 ngày', seconds: 86400 },
  { label: '3 ngày', seconds: 259200 },
  { label: '7 ngày', seconds: 604800 },
]

const MIN_OPTIONS = 2
const MAX_OPTIONS = 10
const MAX_OPTION_LENGTH = 80

interface Props {
  value: PollDraft
  onChange: (next: PollDraft) => void
  onRemove: () => void
}

export function PollEditor({ value, onChange, onRemove }: Props) {
  const canAdd    = value.options.length < MAX_OPTIONS
  const canRemove = value.options.length > MIN_OPTIONS

  function updateOption(idx: number, text: string) {
    const next = [...value.options]
    next[idx] = text.slice(0, MAX_OPTION_LENGTH)
    onChange({ ...value, options: next })
  }

  function addOption() {
    if (!canAdd) return
    onChange({ ...value, options: [...value.options, ''] })
  }

  function removeOption(idx: number) {
    if (!canRemove) return
    onChange({ ...value, options: value.options.filter((_, i) => i !== idx) })
  }

  return (
    <div
      className="mt-2 border border-border rounded-2xl p-3"
      style={{ animation: 'post-in 0.22s ease both' }}
    >
      {/* Option inputs */}
      <div className="flex flex-col gap-2">
        {value.options.map((opt, i) => {
          const remaining = MAX_OPTION_LENGTH - opt.length
          return (
            <div key={i} className="flex items-center gap-2">
              <div className="flex-1 relative border border-border rounded-lg focus-within:border-twitter-500 transition-colors">
                <input
                  type="text"
                  value={opt}
                  onChange={e => updateOption(i, e.target.value)}
                  placeholder={`Lựa chọn ${i + 1}`}
                  maxLength={MAX_OPTION_LENGTH}
                  className="w-full bg-transparent text-text-primary placeholder:text-text-secondary text-[0.9375rem] outline-none px-3 py-2 pr-12"
                />
                {opt.length > 0 && (
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-text-secondary tabular-nums">
                    {remaining}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeOption(i)}
                disabled={!canRemove}
                title="Xoá lựa chọn"
                className="w-7 h-7 flex items-center justify-center rounded-full text-text-secondary hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Add option */}
      <button
        type="button"
        onClick={addOption}
        disabled={!canAdd}
        className="mt-2 flex items-center gap-1.5 text-twitter-500 hover:bg-twitter-500/10 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-[0.875rem] px-3 py-1.5 rounded-full transition-colors cursor-pointer"
      >
        <Plus size={14} strokeWidth={2} />
        Thêm lựa chọn
      </button>

      <div className="border-t border-border mt-3 pt-3 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[0.875rem] text-text-secondary">
          Thời gian bình chọn
          <select
            value={value.duration_seconds}
            onChange={e =>
              onChange({ ...value, duration_seconds: Number(e.target.value) })
            }
            className="bg-transparent text-text-primary font-semibold border border-border rounded-lg px-2 py-1 outline-none focus:border-twitter-500 cursor-pointer"
          >
            {DURATIONS.map(d => (
              <option key={d.seconds} value={d.seconds}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onRemove}
          className="text-red-500 hover:bg-red-500/10 font-semibold text-[0.875rem] px-3 py-1.5 rounded-full transition-colors cursor-pointer"
        >
          Xoá bình chọn
        </button>
      </div>
    </div>
  )
}
