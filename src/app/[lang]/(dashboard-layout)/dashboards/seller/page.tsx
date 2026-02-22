import * as React from "react"

import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { OverviewStats } from "./_components/overview-stats"
import { PerformanceChart } from "./_components/performance-chart"
import { QuickActions } from "./_components/quick-actions"
import { RecentOrders } from "./_components/recent-orders"
import { StockAlerts } from "./_components/stock-alerts"
import { TeamMemberBanner } from "./_components/team-member-banner"
import { WhatsAppStockConsultBanner } from "./_components/whatsapp-stock-consult-banner"
import { Shell } from "@/components/shell"
import {
  getAssignedWhatsAppInboundKey,
  getPerformanceData,
  getQuickActions,
  getRecentOrders,
  getSellerStats,
  getStockAlerts,
} from "./_lib/queries"

export const metadata: Metadata = {
  title: "Seller Overview",
  description:
    "Seller dashboard overview with sales stats, orders, and stock alerts",
}

interface SellerOverviewPageProps {
  params: Promise<{ lang: string }>
}

export default async function SellerOverviewPage({
  params,
}: SellerOverviewPageProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "dashboard:seller:access")

  const locale = resolveLocaleParam(lang)
  const [
    dictionary,
    sellerStats,
    recentOrders,
    stockAlerts,
    performanceData,
    quickActions,
    assignedInboundKey,
  ] = await Promise.all([
    getDictionary(locale),
    getSellerStats(),
    getRecentOrders(),
    getStockAlerts(),
    getPerformanceData(),
    getQuickActions(),
    getAssignedWhatsAppInboundKey(),
  ])
  const sellerDictionary = dictionary.sellerDashboard

  return (
    <Shell className="gap-4 p-2 sm:p-4">
      {/* Team Member Indicator Banner */}
      <TeamMemberBanner />

      {/* WhatsApp stock consultation access */}
      {assignedInboundKey ? (
        <WhatsAppStockConsultBanner inboundKey={assignedInboundKey} />
      ) : null}

      {/* Mobile-first: Stack components vertically */}
      <div className="space-y-4">
        {/* Overview Statistics - Mobile optimized cards */}
        <OverviewStats
          stats={sellerStats}
          dictionary={sellerDictionary.overviewStats}
          locale={locale}
        />

        {/* Quick Actions - Prominent mobile buttons */}
        <QuickActions
          actions={quickActions}
          dictionary={sellerDictionary.quickActions}
          locale={locale}
        />

        {/* Performance Chart - Responsive chart */}
        <PerformanceChart
          data={performanceData}
          dictionary={sellerDictionary.performance}
          locale={locale}
        />

        {/* Stock Alerts - Critical for sellers */}
        <StockAlerts
          alerts={stockAlerts}
          dictionary={sellerDictionary.stockAlerts}
          locale={locale}
        />

        {/* Recent Orders - Mobile-friendly table */}
        <RecentOrders
          orders={recentOrders}
          dictionary={sellerDictionary.recentOrders}
          locale={locale}
        />
      </div>
    </Shell>
  )
}
