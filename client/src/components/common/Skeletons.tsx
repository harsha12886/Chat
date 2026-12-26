export function RoomListSkeleton() {
  return (
    <div className="space-y-1.5 px-2 py-1" aria-label="Loading rooms">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2">
          <div className="skeleton-shimmer h-8 w-8 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <div className="skeleton-shimmer h-3 w-24 rounded-full" />
            <div className="skeleton-shimmer h-2.5 w-36 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MessageListSkeleton() {
  return (
    <div className="space-y-5 p-5" aria-label="Loading messages">
      {[false, true, false, false, true].map((mine, idx) => (
        <div
          key={idx}
          className={`flex items-start gap-3 ${mine ? 'justify-end' : 'justify-start'}`}
        >
          {!mine && <div className="skeleton-shimmer h-8 w-8 shrink-0 rounded-full" />}
          <div className={`space-y-1.5 ${mine ? 'items-end flex flex-col' : ''}`}>
            <div className="skeleton-shimmer h-2.5 w-24 rounded-full" />
            <div
              className={`skeleton-shimmer h-10 rounded-2xl ${
                idx % 2 === 0 ? 'w-64' : 'w-44'
              }`}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
