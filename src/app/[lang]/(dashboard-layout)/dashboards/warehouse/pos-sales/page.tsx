import * as React from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { BarChart3 } from "lucide-react"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"

import { Button } from "@/components/ui/button"
import { POSSalesTable } from "@/components/dashboards/pos-sales/_components"
import {
  getPOSSalePaymentMethodCounts,
  getPOSSaleStatusCounts,
  getPOSSaleWarehouseCounts,
  getPOSSales,
} from "@/components/dashboards/pos-sales/_lib/queries"
import { getPOSSalesSchema } from "@/components/dashboards/pos-sales/_lib/validations"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface POSSalesPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export async function generateMetadata({
  params,
}: POSSalesPageProps): Promise<Metadata> {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  const pageDictionary = dictionary.warehouseDashboard.posSales.listPage

  return {
    title: pageDictionary.metadataTitle,
    description: pageDictionary.metadataDescription,
  }
}

export default async function POSSalesPage({
  params,
  searchParams,
}: POSSalesPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  const resolvedSearchParams = await searchParams
  const posSalesDictionary = dictionary.warehouseDashboard.posSales
  const pageDictionary = posSalesDictionary.listPage

  const search = getPOSSalesSchema.parse(resolvedSearchParams)

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  // Get the warehouse managed by this user
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    select: {
      id: true,
      name: true,
    },
  })

  if (!warehouse) {
    redirect(
      ensureLocalizedPathname("/dashboards/warehouse/no-warehouse", locale)
    )
  }

  const tablePromise = Promise.all([
    getPOSSales(search, warehouse.id),
    getPOSSaleStatusCounts(warehouse.id),
    getPOSSalePaymentMethodCounts(warehouse.id),
    getPOSSaleWarehouseCounts(warehouse.id),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {pageDictionary.title}
          </h1>
          <p className="text-muted-foreground">
            {pageDictionary.descriptionForWarehouse.replace(
              "{warehouse}",
              warehouse.name
            )}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link
            href={ensureLocalizedPathname(
              "/dashboards/warehouse/pos-sales/stats",
              locale
            )}
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            {pageDictionary.viewReports}
          </Link>
        </Button>
      </div>
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "10rem",
              "12rem",
              "10rem",
              "10rem",
              "12rem",
              "10rem",
              "12rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <POSSalesTable
          promises={tablePromise}
          warehouseId={warehouse.id}
          warehouseName={warehouse.name}
          locale={locale}
          dictionary={posSalesDictionary.table}
        />
      </React.Suspense>
    </Shell>
  )
}
