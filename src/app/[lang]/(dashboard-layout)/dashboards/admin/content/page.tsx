import * as React from "react"

import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Shell } from "@/components/shell"
import {
  ContentFilters,
  ContentPageBody,
  ContentPageHeader,
} from "./_components"
import { getContent, getContentStats } from "./_lib/queries"
import { getContentSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface ContentPageProps {
  searchParams: Promise<SearchParams>
}

export default async function ContentPage(props: ContentPageProps) {
  const searchParams = await props.searchParams
  const search = getContentSchema.parse({
    ...searchParams,
    per_page: 12,
    sort: searchParams.sort ?? ["isPinned.desc", "createdAt.desc"],
  })

  const promises = Promise.all([getContent(search), getContentStats()])

  return (
    <Shell className="gap-6">
      <ContentPageHeader />
      <ContentFilters />
      <React.Suspense fallback={<ContentPageSkeleton />}>
        <ContentPageBody promises={promises} />
      </React.Suspense>
    </Shell>
  )
}

function ContentPageSkeleton() {
  return (
    <>
      {/* Stats skeleton */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="flex items-center gap-3 p-4">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="h-7 w-10" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Cards skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-16" />
              </div>
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <div className="flex items-center justify-between pt-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3.5 w-8" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}
