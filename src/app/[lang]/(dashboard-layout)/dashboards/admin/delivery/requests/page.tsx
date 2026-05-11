import * as React from "react"
import { Users } from "lucide-react"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { RequestsContent } from "./_components/requests-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

interface DeliveryRequestsPageProps {
  params: Promise<{ lang: string }>
}

export default async function DeliveryRequestsPage(
  props: DeliveryRequestsPageProps
) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.adminDashboard.delivery.requests

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-500/10">
          <Users className="h-6 w-6 text-orange-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t.title}</h1>
          <p className="text-muted-foreground">{t.description}</p>
        </div>
      </div>

      {/* Requests Table */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={6}
            filterCount={1}
            cellWidths={["12rem", "10rem", "12rem", "8rem", "8rem", "8rem"]}
            shrinkZero
          />
        }
      >
        <RequestsContent dictionary={t} />
      </React.Suspense>
    </Shell>
  )
}
