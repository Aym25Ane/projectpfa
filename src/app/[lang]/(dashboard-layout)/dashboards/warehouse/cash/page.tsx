import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { DateRangePreset } from "@/components/dashboards/cash-management/_lib/types"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"

import {
  CashManagementDashboard,
  DateRangeSelector,
  getCashDashboardData,
} from "@/components/dashboards/cash-management"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface PageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

const VALID_PERIODS: DateRangePreset[] = [
  "today",
  "yesterday",
  "last7days",
  "last30days",
  "thisMonth",
  "lastMonth",
  "allTime",
]

export default async function CashManagementPage({
  params,
  searchParams,
}: PageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const resolvedSearchParams = await searchParams

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Parse period from URL params
  const periodParam =
    typeof resolvedSearchParams.period === "string"
      ? resolvedSearchParams.period
      : "today"
  const period = VALID_PERIODS.includes(periodParam as DateRangePreset)
    ? (periodParam as DateRangePreset)
    : "today"

  // Get dictionary and warehouse in parallel
  const [dictionary, warehouse] = await Promise.all([
    getDictionary(locale),
    db.warehouse.findFirst({
      where: {
        managers: {
          some: { id: session.user.id },
        },
      },
      select: {
        id: true,
        name: true,
      },
    }),
  ])

  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  // Get cash management data with period filter
  const data = await getCashDashboardData(warehouse.id, period)

  const cashDict = dictionary.warehouseDashboard.cashManagement
  const periodLabels = cashDict.periodLabels

  return (
    <Shell>
      <div className="space-y-6">
        {/* Header with Period Selector */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {cashDict.pageTitle}
            </h1>
            <p className="text-muted-foreground">
              {cashDict.pageDescription} • {periodLabels[period]}
            </p>
          </div>
          <React.Suspense
            fallback={
              <div className="h-8 w-64 animate-pulse bg-muted rounded" />
            }
          >
            <DateRangeSelector
              value={period}
              dictionary={cashDict.dateRangeSelector}
            />
          </React.Suspense>
        </div>

        <CashManagementDashboard
          warehouseId={warehouse.id}
          data={data}
          canWithdraw={true}
          canSetInitialBalance={false}
          warehouseName={warehouse.name}
          showHeader={false}
          periodLabel={periodLabels[period]}
          dictionary={cashDict}
        />
      </div>
    </Shell>
  )
}
