import * as React from "react"

import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Shell } from "@/components/shell"
import { BannersPageBody, BannersPageHeader } from "./_components"
import { getBanners } from "./_lib/queries"
import { getBannersSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface BannersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function BannersPage(props: BannersPageProps) {
  const searchParams = await props.searchParams
  const search = getBannersSchema.parse(searchParams)

  const promises = getBanners(search)

  return (
    <Shell className="gap-6">
      <BannersPageHeader />
      <React.Suspense fallback={<BannersPageSkeleton />}>
        <BannersPageBody promises={promises} />
      </React.Suspense>
    </Shell>
  )
}

function BannersPageSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i}>
          <CardContent className="space-y-3 p-4">
            <Skeleton className="h-24 w-full rounded-lg" />
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-4 w-24" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
