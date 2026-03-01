import * as React from "react"
import Link from "next/link"
import { BarChart3 } from "lucide-react"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"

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

  const pageDictionary = dictionary.adminDashboard.posSales.listPage

  return {
    title: pageDictionary.metadataTitle,
    description: pageDictionary.metadataDescription,
  }
}

export default async function AdminPOSSalesPage({
  params,
  searchParams,
}: POSSalesPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  const resolvedSearchParams = await searchParams
  const search = getPOSSalesSchema.parse(resolvedSearchParams)
  const posSalesDictionary = dictionary.adminDashboard.posSales
  const pageDictionary = posSalesDictionary.listPage

  const tablePromise = Promise.all([
    getPOSSales(search),
    getPOSSaleStatusCounts(),
    getPOSSalePaymentMethodCounts(),
    getPOSSaleWarehouseCounts(),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {pageDictionary.title}
          </h1>
          <p className="text-muted-foreground">{pageDictionary.description}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link
            href={ensureLocalizedPathname(
              "/dashboards/admin/pos-sales/stats",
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
          locale={locale}
          dictionary={posSalesDictionary.table}
        />
      </React.Suspense>
    </Shell>
  )
}
