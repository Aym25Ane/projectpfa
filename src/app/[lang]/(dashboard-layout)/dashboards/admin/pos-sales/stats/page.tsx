import * as React from "react"
import { BarChart3 } from "lucide-react"

import type { DateRangePreset } from "@/components/dashboards/pos-sales/_lib/types"
import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DateRangeSelector,
  POSSalesStatsDashboard,
  WarehouseSelector,
} from "@/components/dashboards/pos-sales/_components/stats"
import {
  getPOSSalesExtendedStats,
  getWarehousesForStats,
} from "@/components/dashboards/pos-sales/_lib/queries"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface StatsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

type StatsDashboardDictionary = React.ComponentProps<
  typeof POSSalesStatsDashboard
>["dictionary"]

export async function generateMetadata({
  params,
}: StatsPageProps): Promise<Metadata> {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  const statsDictionary = dictionary.adminDashboard.posSales.statsPage

  return {
    title: statsDictionary.metadataTitle,
    description: statsDictionary.metadataDescription,
  }
}

function StatCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </CardContent>
    </Card>
  )
}

function ChartSkeleton({ title }: { title?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        {title ? (
          <Skeleton className="h-5 w-40" />
        ) : (
          <Skeleton className="h-5 w-32" />
        )}
      </CardHeader>
      <CardContent>
        <div className="h-[250px] flex items-end gap-2 pt-4">
          {/* Simulated bar chart skeleton */}
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton
              key={i}
              className="flex-1 rounded-t"
              style={{
                height: `${Math.random() * 60 + 40}%`,
              }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function PieChartSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-5 w-36" />
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Skeleton className="h-[180px] w-[180px] rounded-full" />
          <div className="flex-1 space-y-3 w-full">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function TableSkeleton({ title: _title }: { title: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Table header */}
          <div className="flex items-center gap-4 pb-2 border-b">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
          </div>
          {/* Table rows */}
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-2">
              <Skeleton className="h-4 w-8" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function StatsSkeleton() {
  return (
    <div className="space-y-6">
      {/* Primary Metrics - 4 cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCardSkeleton key={`primary-${i}`} />
        ))}
      </div>

      {/* Secondary Metrics - 4 cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCardSkeleton key={`secondary-${i}`} />
        ))}
      </div>

      {/* Alert placeholder */}
      <Skeleton className="h-20 rounded-lg" />

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <PieChartSkeleton />
      </div>

      {/* Tables Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <TableSkeleton title="" />
        <TableSkeleton title="" />
      </div>
    </div>
  )
}

async function StatsContent({
  warehouseId,
  period,
  periodLabels,
  locale,
  dashboardDictionary,
  customDateRange,
}: {
  warehouseId: number | undefined
  period: DateRangePreset
  periodLabels: Record<DateRangePreset, string>
  locale: string
  dashboardDictionary: StatsDashboardDictionary
  customDateRange?: { from?: Date; to?: Date }
}) {
  const stats = await getPOSSalesExtendedStats(
    warehouseId,
    period,
    customDateRange
  )

  return (
    <POSSalesStatsDashboard
      stats={stats}
      periodLabel={periodLabels[period]}
      locale={locale}
      dictionary={dashboardDictionary}
    />
  )
}

export default async function AdminPOSSalesStatsPage({
  params,
  searchParams,
}: StatsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const statsDictionary = dictionary.adminDashboard.posSales.statsPage

  const periodLabels = statsDictionary.periodLabels as Record<
    DateRangePreset,
    string
  >
  const filterLabels = statsDictionary.filters

  const resolvedSearchParams = await searchParams

  const parseDateParam = (value: string | undefined) => {
    if (!value) return undefined

    const numericValue = Number(value)
    if (!Number.isNaN(numericValue)) {
      const numericDate = new Date(numericValue)
      if (!Number.isNaN(numericDate.getTime())) {
        return numericDate
      }
    }

    const dateValue = new Date(value)
    return Number.isNaN(dateValue.getTime()) ? undefined : dateValue
  }

  // Get the period from search params, default to "today"
  const periodParam = resolvedSearchParams.period as string | undefined
  const period: DateRangePreset = [
    "today",
    "yesterday",
    "last7days",
    "last30days",
    "currentMonth",
    "lastMonth",
    "last2Months",
    "last3Months",
    "custom",
  ].includes(periodParam ?? "")
    ? (periodParam as DateRangePreset)
    : "today"

  const fromParam = resolvedSearchParams.from as string | undefined
  const toParam = resolvedSearchParams.to as string | undefined

  const fromDate = parseDateParam(fromParam)
  const toDate = parseDateParam(toParam)

  const customDateRange =
    period === "custom" && (fromDate || toDate)
      ? {
          from: fromDate,
          to: toDate,
        }
      : undefined

  // Get warehouseId from search params (undefined means all warehouses)
  const warehouseIdParam = resolvedSearchParams.warehouseId as
    | string
    | undefined
  const warehouseId = warehouseIdParam
    ? parseInt(warehouseIdParam, 10)
    : undefined

  // Get warehouses for filter dropdown
  const warehouses = await getWarehousesForStats()

  // Find selected warehouse name for display
  const selectedWarehouse = warehouseId
    ? warehouses.find((w) => w.id === warehouseId)
    : null

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-full p-2 bg-primary/10">
            <BarChart3 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {statsDictionary.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {selectedWarehouse
                ? statsDictionary.analyticsForWarehouse.replace(
                    "{warehouse}",
                    selectedWarehouse.name
                  )
                : statsDictionary.analyticsAllWarehouses}
            </p>
          </div>
        </div>
        <div className="flex w-full min-w-0 flex-col gap-3 lg:w-auto lg:flex-row lg:items-center">
          <WarehouseSelector
            warehouses={warehouses}
            selectedId={warehouseId ?? null}
            selectWarehousePlaceholder={filterLabels.selectWarehousePlaceholder}
            allWarehousesLabel={filterLabels.allWarehousesLabel}
          />
          <DateRangeSelector
            value={period}
            from={fromDate}
            to={toDate}
            labels={periodLabels}
            ariaLabel={filterLabels.dateRangeSelectorAriaLabel}
            selectPeriodPlaceholder={filterLabels.selectPeriodPlaceholder}
            selectCustomDateRangePlaceholder={
              filterLabels.selectCustomDateRangePlaceholder
            }
          />
        </div>
      </div>

      {/* Stats Dashboard */}
      <React.Suspense fallback={<StatsSkeleton />}>
        <StatsContent
          warehouseId={warehouseId}
          period={period}
          periodLabels={periodLabels}
          locale={locale}
          dashboardDictionary={statsDictionary.dashboard}
          customDateRange={customDateRange}
        />
      </React.Suspense>
    </Shell>
  )
}
