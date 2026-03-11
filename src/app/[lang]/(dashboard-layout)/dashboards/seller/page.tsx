import * as React from "react"

import type { Metadata } from "next"
import type { DateRangePreset } from "./types"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { DashboardStatsCards } from "./_components/dashboard-stats-cards"
import { DateRangeSelector } from "./_components/date-range-selector"
import { DeliveryBreakdownChart } from "./_components/delivery-breakdown-chart"
import { QuickActions } from "./_components/quick-actions"
import { RecentOrders } from "./_components/recent-orders"
import { RevenueChart } from "./_components/revenue-chart"
import { TeamMemberBanner } from "./_components/team-member-banner"
import { WhatsAppStockConsultBanner } from "./_components/whatsapp-stock-consult-banner"
import { Shell } from "@/components/shell"
import {
  getDashboardStats,
  getDeliveryBreakdown,
  getRevenueChartData,
} from "./_lib/dashboard-queries"
import {
  getAssignedWhatsAppInboundKey,
  getQuickActions,
  getRecentOrders,
} from "./_lib/queries"

export const metadata: Metadata = {
  title: "Seller Dashboard",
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

  // Validate and default the period
  const selectedPeriod: DateRangePreset = isValidPreset(period)
    ? period
    : "this_month"

  // Fetch all data in parallel
  const [
    dictionary,
    dashboardStats,
    revenueChartData,
    deliveryBreakdown,
    recentOrders,
    quickActions,
    assignedInboundKey,
  ] = await Promise.all([
    getDictionary(locale),
    getDashboardStats(selectedPeriod),
    getRevenueChartData(selectedPeriod),
    getDeliveryBreakdown(selectedPeriod),
    getRecentOrders(),
    getQuickActions(),
    getAssignedWhatsAppInboundKey(),
  ])

  const sellerDictionary = dictionary.sellerDashboard

  return (
    <Shell className="gap-3 p-2 sm:gap-4 sm:p-4">
      {/* Team Member Indicator Banner */}
      <TeamMemberBanner />

      {/* WhatsApp stock consultation access */}
      {assignedInboundKey ? (
        <WhatsAppStockConsultBanner inboundKey={assignedInboundKey} />
      ) : null}

      {/* Dashboard Header with Date Selector - Compact on mobile */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight">
          {sellerDictionary.dashboard.title}
        </h1>
        <DateRangeSelector
          value={selectedPeriod}
          dictionary={sellerDictionary.dateRange}
        />
      </div>

      {/* Main Dashboard Content */}
      <div className="space-y-4">
        {/* Statistics Cards */}
        <DashboardStatsCards
          stats={dashboardStats}
          dictionary={sellerDictionary.statsCards}
        />

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Revenue Chart - Takes 2 columns on large screens */}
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

          {/* Delivery Breakdown Chart */}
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

        {/* Quick Actions */}
        <QuickActions
          actions={quickActions}
          dictionary={sellerDictionary.quickActions}
          locale={locale}
        />

        {/* Recent Orders */}
        <RecentOrders
          orders={recentOrders}
          dictionary={sellerDictionary.recentOrders}
          locale={locale}
        />
      </div>
    </Shell>
  )
}
