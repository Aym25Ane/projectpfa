import { Skeleton } from "@/components/ui/skeleton"

export default function ProductDetailLoading() {
  return (
    <div className="container mx-auto space-y-6 px-4 py-4 sm:space-y-8 sm:px-6 sm:py-6">
      {/* Header Skeleton */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <Skeleton className="h-9 w-40" />
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Skeleton className="h-9 w-full sm:w-28" />
            <Skeleton className="h-9 w-full sm:w-28" />
            <Skeleton className="h-9 w-10" />
          </div>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-10 w-64 max-w-full" />
          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-6 w-20" />
            ))}
          </div>
        </div>
      </div>

      <Skeleton className="h-px w-full" />

      {/* Main Content Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-4 lg:col-span-5">
          <Skeleton className="aspect-[4/3] w-full rounded-xl" />
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton
                key={index}
                className="aspect-square w-full rounded-md"
              />
            ))}
          </div>
        </div>
        <div className="space-y-4 lg:col-span-7">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-24 w-full rounded-lg" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-32 w-full rounded-lg" />
            <Skeleton className="h-32 w-full rounded-lg" />
          </div>
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      </div>

      {/* Variants Table Skeleton */}
      <div className="space-y-4 lg:space-y-6">
        <Skeleton className="h-px w-full" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>

      {/* Barcode Generator Skeleton */}
      <div className="space-y-4 lg:space-y-6">
        <Skeleton className="h-px w-full" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-60 w-full rounded-lg" />
      </div>

      {/* Placeholder Sections Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="rounded-lg border border-dashed border-muted bg-muted/30 p-6 text-center lg:p-8"
          >
            <Skeleton className="mx-auto h-6 w-40" />
            <Skeleton className="mx-auto mt-4 h-4 w-full" />
            <Skeleton className="mx-auto mt-2 h-4 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  )
}
