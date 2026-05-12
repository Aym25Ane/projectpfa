import type { Metadata } from "next"

import { analyticsData } from "./_data/mock-data"

import { DateRangeFilter } from "./_components/date-range-filter"
import { DeliveryPerformanceChart } from "./_components/delivery-performance-chart"
import { FinancialOverview } from "./_components/financial-overview"
import { InventoryOverview } from "./_components/inventory-overview"
import { LowStockAlerts } from "./_components/low-stock-alerts"
import { OrdersOverview } from "./_components/orders-overview"
import { OrderStatusChart } from "./_components/order-status-chart"
import { RegionalDeliveryTable } from "./_components/regional-delivery-table"
import { RevenueChart } from "./_components/revenue-chart"
import { SellerLeaderboard } from "./_components/seller-leaderboard"
import { TopProductsTable } from "./_components/top-products-table"
import { WarehousePerformance } from "./_components/warehouse-performance"

export const metadata: Metadata = {
  title: "Business Analytics",
  description: "Platform performance and business intelligence dashboard",
}

export default function AnalyticsV2Page() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Business Analytics</h1>
          <p className="text-muted-foreground">
            Monitor platform performance, sales, and operations
          </p>
        </div>
        <DateRangeFilter />
      </div>

      {/* Financial Overview Section */}
      <FinancialOverview data={analyticsData.financial} />

      {/* Orders Overview Section */}
      <OrdersOverview data={analyticsData.orders} />

      {/* Charts Row - Revenue & Order Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <RevenueChart data={analyticsData.revenueTimeSeries} />
        <OrderStatusChart data={analyticsData.orderStatusDistribution} />
      </div>

      {/* Delivery Performance Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DeliveryPerformanceChart data={analyticsData.deliveryCompanies} />
        <RegionalDeliveryTable data={analyticsData.regionalDelivery} />
      </div>

      {/* Seller Analytics Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SellerLeaderboard
          data={analyticsData.sellers.topSellersBySales}
          title="Top Sellers by Sales"
          description="Best performing sellers by total revenue"
        />
        <SellerLeaderboard
          data={analyticsData.sellers.highCancellationSellers}
          title="High Cancellation Sellers"
          description="Sellers with high cancellation rates requiring attention"
          showCancellationRate
        />
      </div>

      {/* Product & Inventory Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TopProductsTable
            data={analyticsData.products.topSellingProducts}
            title="Top Selling Products"
            description="Best performing products by sales volume"
          />
        </div>
        <LowStockAlerts data={analyticsData.products.lowStockAlerts} />
      </div>

      {/* Inventory & Warehouse Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <InventoryOverview
          inventory={analyticsData.inventory}
          products={analyticsData.products}
        />
        <WarehousePerformance data={analyticsData.warehouses} />
      </div>

      {/* High Return Products */}
      <TopProductsTable
        data={analyticsData.products.highReturnProducts}
        title="High Return Rate Products"
        description="Products with high return rates requiring attention"
      />
    </div>
  )
}
