export function NotificationsEmpty() {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
      <h2 className="text-[1.75rem] font-black text-text-primary tracking-tight">
        Chưa có thông báo nào
      </h2>
      <p className="mt-2 text-text-secondary text-[0.9375rem] max-w-[340px] leading-[1.5625]">
        Khi có ai đó thích, bình luận, trả lời hoặc theo dõi bạn, thông báo sẽ xuất hiện ở đây.
      </p>
    </div>
  )
}
