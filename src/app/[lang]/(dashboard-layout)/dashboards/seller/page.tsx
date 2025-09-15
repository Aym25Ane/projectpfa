import * as React from "react"
import type { Metadata } from "next"

import { Shell } from "@/components/shell"
import { OverviewStats } from "./_components/overview-stats"
import { QuickActions } from "./_components/quick-actions"
import { RecentOrders } from "./_components/recent-orders"
import { StockAlerts } from "./_components/stock-alerts"
import { PerformanceChart } from "./_components/performance-chart"
import { 
  getSellerStats, 
  getRecentOrders, 
  getStockAlerts,
  getPerformanceData,
  getQuickActions 
} from "./_lib/queries"

export const metadata: Metadata = {
  title: "Seller Overview",
  description: "Seller dashboard overview with sales stats, orders, and stock alerts",
}


export default async function SellerOverviewPage() {

  // Parallel data fetching for better performance
  const [sellerStats, recentOrders, stockAlerts, performanceData, quickActions] = await Promise.all([
    getSellerStats(),
    getRecentOrders(),
    getStockAlerts(),
    getPerformanceData(),
    getQuickActions(),
  ])

  return (
    <Shell className="gap-4 p-2 sm:p-4">
      {/* Mobile-first: Stack components vertically */}
      <div className="space-y-4">
        {/* Overview Statistics - Mobile optimized cards */}
        <OverviewStats stats={sellerStats} />

        {/* Quick Actions - Prominent mobile buttons */}
        <QuickActions actions={quickActions} />

        {/* Performance Chart - Responsive chart */}
        <PerformanceChart data={performanceData} />

        {/* Stock Alerts - Critical for sellers */}
        <StockAlerts alerts={stockAlerts} />

        {/* Recent Orders - Mobile-friendly table */}
        <RecentOrders orders={recentOrders} />
      </div>
    </Shell>
  )
}
