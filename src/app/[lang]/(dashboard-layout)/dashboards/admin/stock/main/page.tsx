import * as React from "react"
import Link from "next/link"
import { Package, Plus } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { ProductSearchFilters } from "./_components/product-search-filters"
import { ProductStockGrid } from "./_components/product-stock-grid"
import { StockStatistics } from "./_components/stock-statistics"
import { Shell } from "@/components/shell"
import {
  getCategories,
  getMainStockProducts,
  getMainStockStatistics,
} from "./_lib/queries"
import { getMainStockSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface MainStockPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function MainStockPage(props: MainStockPageProps) {
  const params = await props.params
  const locale = params.lang
  const searchParams = await props.searchParams
  const search = getMainStockSchema.parse(searchParams)

  const promises = Promise.all([
    getMainStockStatistics("admin"), // Admin sees buy prices
    getMainStockProducts(search),
    getCategories(),
  ])

  return (
    <Shell className="gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Main Warehouse Overview
          </h1>
          <p className="text-muted-foreground">
            Monitor and manage your central inventory
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/admin/purchases/new",
                locale
              )}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Stock
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/admin/stock/transfers",
                locale
              )}
            >
              <Package className="mr-2 h-4 w-4" />
              Transfer Stock
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <React.Suspense
        fallback={
          <div className="space-y-6">
            {/* Statistics skeleton */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-32 rounded-lg bg-muted animate-pulse"
                />
              ))}
            </div>

            {/* Filters skeleton */}
            <div className="flex items-center gap-4">
              <div className="h-10 w-80 rounded-md bg-muted animate-pulse" />
              <div className="h-10 w-40 rounded-md bg-muted animate-pulse" />
              <div className="h-10 w-40 rounded-md bg-muted animate-pulse" />
            </div>

            {/* Grid skeleton */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 rounded-lg bg-muted animate-pulse"
                />
              ))}
            </div>
          </div>
        }
      >
        <MainStockContent promises={promises} />
      </React.Suspense>
    </Shell>
  )
}

interface MainStockContentProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getMainStockStatistics>>,
      Awaited<ReturnType<typeof getMainStockProducts>>,
      Awaited<ReturnType<typeof getCategories>>,
    ]
  >
}

async function MainStockContent({ promises }: MainStockContentProps) {
  const [statistics, productsData, categories] = await promises

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <StockStatistics statistics={statistics} />

      {/* Search and Filters */}
      <ProductSearchFilters categories={categories} />

      {/* Products Grid */}
      <ProductStockGrid
        data={productsData.data}
        pageCount={productsData.pageCount}
        total={productsData.total}
        page={productsData.page}
        perPage={productsData.perPage}
      />
    </div>
  )
}
