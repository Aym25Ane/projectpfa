export function DeliveryHomeSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="h-16 rounded-lg bg-muted animate-pulse" />
      <div className="h-20 rounded-lg bg-muted animate-pulse" />
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>
      <div className="h-40 rounded-lg bg-muted animate-pulse" />
    </div>
  )
}
