import * as React from "react"
import Link from "next/link"
import { PackageCheck } from "lucide-react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Button } from "@/components/ui/button"
import { DeliveryPageHeader } from "../_components/delivery-page-header"
import { UnifiedDeliveryContent } from "../_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface ReturnsPageProps {
  searchParams: Promise<SearchParams>
  params: Promise<{ lang: string }>
}

export default async function ReturnsPage(props: ReturnsPageProps) {
  const [searchParams, params] = await Promise.all([
    props.searchParams,
    props.params,
  ])
  const locale = resolveLocaleParam(params.lang)
  const dictionary = await getDictionary(locale)

  return (
    <Shell className="gap-4">
      <DeliveryPageHeader category="returns">
        <Button asChild>
          <Link
            href={`/${params.lang}/dashboards/admin/delivery/returns/restock`}
          >
            <PackageCheck className="mr-2 h-4 w-4" />
            {dictionary.navigation.restockReturns}
          </Link>
        </Button>
      </DeliveryPageHeader>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={3}
            cellWidths={[
              "8rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "8rem",
              "8rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <UnifiedDeliveryContent
          searchParams={searchParams}
          category="returns"
          excludeRestocked
        />
      </React.Suspense>
    </Shell>
  )
}
