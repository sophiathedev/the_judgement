'use client'

import { Mail } from 'lucide-react'

interface Props {
  onStart: () => void
}

export function MessagesEmpty({ onStart }: Props) {
  return (
    <div className="flex flex-col items-center text-center px-8 py-16">
      <div className="w-16 h-16 rounded-full bg-twitter-500/10 text-twitter-500 flex items-center justify-center mb-4">
        <Mail size={32} />
      </div>
      <h2 className="text-[1.75rem] font-black text-text-primary mb-2">
        Gửi tin nhắn cho bất kỳ ai
      </h2>
      <p className="text-text-secondary text-[0.9375rem] mb-6 max-w-[360px]">
        Trò chuyện riêng với bạn bè và những người bạn quan tâm trên The Judgement.
      </p>
      <button
        onClick={onStart}
        className="px-5 py-2.5 rounded-full bg-twitter-500 hover:bg-twitter-600 text-white font-bold text-[0.9375rem] transition-colors cursor-pointer"
      >
        Bắt đầu tin nhắn
      </button>
    </div>
  )
}
