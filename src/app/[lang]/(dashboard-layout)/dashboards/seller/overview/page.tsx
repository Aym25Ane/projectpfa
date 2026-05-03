import * as React from "react"

import type { Metadata } from "next"
import type { DateRangePreset } from "../types"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { DashboardStatsCards } from "../_components/dashboard-stats-cards"
import { DateRangeSelector } from "../_components/date-range-selector"
import { DeliveryBreakdownChart } from "../_components/delivery-breakdown-chart"
import { QuickActions } from "../_components/quick-actions"
import { RevenueChart } from "../_components/revenue-chart"
import { SellerInsightsPanel } from "../_components/seller-insights-panel"
import { TeamMemberBanner } from "../_components/team-member-banner"
import { WhatsAppStockConsultBanner } from "../_components/whatsapp-stock-consult-banner"
import { Shell } from "@/components/shell"
import {
  getDashboardStats,
  getDeliveryBreakdown,
  getRevenueChartData,
} from "../_lib/dashboard-queries"
import { getAssignedWhatsAppInboundKey, getQuickActions } from "../_lib/queries"

export const metadata: Metadata = {
  title: "Seller Overview",
  description:
    "Seller dashboard with sales statistics, revenue analytics, and delivery tracking",
}

interface SellerOverviewPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<{ period?: string }>
}

const validPresets: DateRangePreset[] = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "last_3_months",
  "last_6_months",
  "all_time",
]

function isValidPreset(value: string | undefined): value is DateRangePreset {
  return validPresets.includes(value as DateRangePreset)
}

export default async function SellerOverviewPage({
  params,
  searchParams,
}: SellerOverviewPageProps) {
  const { lang } = await params
  const { period } = await searchParams
  const locale = resolveLocaleParam(lang)

  const selectedPeriod: DateRangePreset = isValidPreset(period)
    ? period
    : "this_month"

  const [
    dictionary,
    dashboardStats,
    revenueChartData,
    deliveryBreakdown,
    quickActions,
    assignedInboundKey,
  ] = await Promise.all([
    getDictionary(locale),
    getDashboardStats(selectedPeriod),
    getRevenueChartData(selectedPeriod),
    getDeliveryBreakdown(selectedPeriod),
    getQuickActions(),
    getAssignedWhatsAppInboundKey(),
  ])
  const sellerDictionary = dictionary.sellerDashboard

  return (
    <Shell className="gap-3 p-2 sm:gap-4 sm:p-4">
      <TeamMemberBanner />

      {assignedInboundKey ? (
        <WhatsAppStockConsultBanner inboundKey={assignedInboundKey} />
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight">
          {sellerDictionary.dashboard.title}
        </h1>
        <DateRangeSelector
          value={selectedPeriod}
          dictionary={sellerDictionary.dateRange}
        />
      </div>

      <div className="space-y-4">
        <DashboardStatsCards
          stats={dashboardStats}
          chartData={revenueChartData}
          dictionary={sellerDictionary.statsCards}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
          <div className="lg:col-span-2">
            <RevenueChart
              data={revenueChartData}
              title={sellerDictionary.charts.revenue.title}
              emptyLabel={sellerDictionary.charts.revenue.empty}
              labels={{
                revenue: sellerDictionary.charts.revenue.labels.revenue,
                orders: sellerDictionary.charts.revenue.labels.orders,
                benefits: sellerDictionary.charts.revenue.labels.benefits,
              }}
            />
          </div>

          <div className="lg:col-span-1">
            <DeliveryBreakdownChart
              data={deliveryBreakdown}
              title={sellerDictionary.charts.delivery.title}
              emptyLabel={sellerDictionary.charts.delivery.empty}
              labels={{
                inProgress: sellerDictionary.charts.delivery.labels.inProgress,
                delivered: sellerDictionary.charts.delivery.labels.delivered,
                returned: sellerDictionary.charts.delivery.labels.returned,
                cancelled: sellerDictionary.charts.delivery.labels.cancelled,
                noAnswer: sellerDictionary.charts.delivery.labels.noAnswer,
                postponed: sellerDictionary.charts.delivery.labels.postponed,
              }}
            />
          </div>
        </div>

        <QuickActions
          actions={quickActions}
          dictionary={sellerDictionary.quickActions}
          locale={locale}
        />

        <SellerInsightsPanel
          stats={dashboardStats}
          labels={sellerDictionary.insightsPanel}
          locale={locale}
        />
      </div>
    </Shell>
  )
}
