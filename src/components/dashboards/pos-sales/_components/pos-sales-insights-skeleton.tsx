import { Skeleton } from "@/components/ui/skeleton"

export function POSSalesInsightsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={`summary-skeleton-${index}`} className="h-40" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <Skeleton key={`breakdown-skeleton-${index}`} className="h-64" />
        ))}
      </div>
    </div>
  )
}
