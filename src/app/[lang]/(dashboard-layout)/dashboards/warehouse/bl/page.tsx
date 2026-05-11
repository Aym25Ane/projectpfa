import * as React from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Plus } from "lucide-react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Button } from "@/components/ui/button"
import { WarehouseUnifiedBLListContent } from "./_components/warehouse-unified-bl-list-content"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getCurrentUserWarehouseId } from "../_lib/warehouse-context"

export const dynamic = "force-dynamic"

type SearchParams = Record<string, string | string[] | undefined>

interface WarehouseBLListPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function WarehouseBLListPage(
  props: WarehouseBLListPageProps
) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.warehouseDashboard.bl

  const warehouseId = await getCurrentUserWarehouseId()

  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  return (
    <Shell className="gap-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t.page.title}</h1>
          <p className="text-muted-foreground">{t.page.description}</p>
        </div>
        <PermissionGate permission="bl:manage">
          <Button asChild>
            <Link href="./bl/add">
              <Plus className="mr-2 h-4 w-4" />
              {t.page.addButton}
            </Link>
          </Button>
        </PermissionGate>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={7}
            filterCount={2}
            cellWidths={[
              "4rem",
              "10rem",
              "8rem",
              "6rem",
              "8rem",
              "10rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <WarehouseUnifiedBLListContent
          searchParams={searchParams}
          warehouseId={warehouseId}
          locale={locale}
          dictionary={t.list}
          deliveryDictionary={dictionary.delivery}
        />
      </React.Suspense>
    </Shell>
  )
}
