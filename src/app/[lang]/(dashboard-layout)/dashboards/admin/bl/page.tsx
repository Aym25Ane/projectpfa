import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { Button } from "@/components/ui/button"
import { UnifiedBLListContent } from "./_components/unified-bl-list-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

export const dynamic = "force-dynamic"

type SearchParams = Record<string, string | string[] | undefined>

interface BLListPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function BLListPage(props: BLListPageProps) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.adminDashboard.bl

  return (
    <Shell className="gap-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t.page.title}</h1>
          <p className="text-muted-foreground">
            {t.page.description}
          </p>
        </div>
        <Button asChild>
          <Link href="./bl/add">
            <Plus className="mr-2 h-4 w-4" />
            {t.page.addButton}
          </Link>
        </Button>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "3rem",
              "12rem",
              "6rem",
              "8rem",
              "5rem",
              "8rem",
              "10rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <UnifiedBLListContent
          searchParams={searchParams}
          locale={locale}
          dictionary={t.list}
          deliveryDictionary={dictionary.delivery}
        />
      </React.Suspense>
    </Shell>
  )
}
