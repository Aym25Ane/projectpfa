import {
  AlertTriangle,
  Award,
  DollarSign,
  Package,
  Percent,
  ReceiptText,
  RefreshCcw,
  ShoppingCart,
  Star,
  TrendingDown,
  Users,
} from "lucide-react"

import type { POSSalesExtendedStats } from "../../_lib/types"

import { formatCurrency } from "@/lib/utils"

import { CashierPerformanceTable } from "./cashier-performance-table"
import { HourlyTrendChart } from "./hourly-trend-chart"
import { PaymentMethodChart } from "./payment-method-chart"
import { StatCard } from "./stat-card"
import { TopProductsTable } from "./top-products-table"

interface POSSalesStatsDashboardProps {
  stats: POSSalesExtendedStats
  periodLabel?: string
}

export function POSSalesStatsDashboard({
  stats,
  periodLabel = "Today",
}: POSSalesStatsDashboardProps) {
  const {
    summary,
    topProducts,
    cashierPerformance,
    hourlyTrend,
    paymentMix,
    loyalty,
    uniqueCustomers,
    itemsSold,
  } = stats

  return (
    <div className="space-y-6">
      {/* Primary Metrics - Revenue Focus */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Gross Revenue"
          value={formatCurrency(summary.revenue.value)}
          change={summary.revenue.change}
          subtitle={summary.comparisonLabel}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatCard
          title="Net Revenue"
          value={formatCurrency(summary.netRevenue.value)}
          change={summary.netRevenue.change}
          subtitle="After returns"
          icon={<TrendingDown className="h-4 w-4" />}
        />
        <StatCard
          title="Total Sales"
          value={summary.sales.value.toLocaleString()}
          change={summary.sales.change}
          subtitle={summary.comparisonLabel}
          icon={<ShoppingCart className="h-4 w-4" />}
        />
        <StatCard
          title="Gross Profit"
          value={formatCurrency(summary.grossProfit.value)}
          change={summary.grossProfit.change}
          subtitle="Revenue - Cost"
          icon={<TrendingDown className="h-4 w-4" />}
          valueClassName={
            summary.grossProfit.value >= 0 ? "text-green-600" : "text-red-600"
          }
        />
      </div>

      {/* Secondary Metrics - Items & Customers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Items Sold"
          value={itemsSold.toLocaleString()}
          icon={<Package className="h-4 w-4" />}
        />
        <StatCard
          title="Unique Customers"
          value={uniqueCustomers.toLocaleString()}
          subtitle="Registered customers"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Returns"
          value={summary.returns.count.toLocaleString()}
          subtitle={
            summary.returns.amount > 0
              ? formatCurrency(summary.returns.amount)
              : "No returns"
          }
          icon={<RefreshCcw className="h-4 w-4" />}
        />
        <StatCard
          title="Discounts Given"
          value={formatCurrency(summary.discounts.totalAmount)}
          subtitle={`${summary.discounts.salesWithDiscount} sales with discount`}
          icon={<Percent className="h-4 w-4" />}
        />
      </div>

      {/* Outstanding Loans Alert */}
      {summary.outstandingLoans.count > 0 && (
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-4 dark:border-orange-800 dark:bg-orange-950">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-fit rounded-full bg-orange-100 p-2 dark:bg-orange-900">
              <AlertTriangle className="h-5 w-5 text-orange-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-orange-800 dark:text-orange-200">
                Outstanding Loans (All Time)
              </p>
              <p className="text-sm text-orange-700 dark:text-orange-300">
                {summary.outstandingLoans.count} unpaid loan
                {summary.outstandingLoans.count > 1 ? "s" : ""} totaling{" "}
                <span className="font-bold">
                  {formatCurrency(summary.outstandingLoans.amount)}
                </span>
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-2xl font-bold text-orange-800 dark:text-orange-200">
                {formatCurrency(summary.outstandingLoans.amount)}
              </p>
              <p className="text-xs text-orange-600">Total Outstanding</p>
            </div>
          </div>
        </div>
      )}

      {/* Returns Alert if significant */}
      {summary.returns.count > 0 && summary.returns.amount > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-fit rounded-full bg-red-100 p-2 dark:bg-red-900">
              <RefreshCcw className="h-5 w-5 text-red-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-red-800 dark:text-red-200">
                Returns in {periodLabel}
              </p>
              <p className="text-sm text-red-700 dark:text-red-300">
                {summary.returns.count} sale
                {summary.returns.count > 1 ? "s" : ""} returned, totaling{" "}
                <span className="font-bold">
                  {formatCurrency(summary.returns.amount)}
                </span>{" "}
                in lost revenue
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <HourlyTrendChart
            data={hourlyTrend}
            title={`Sales Activity (${periodLabel})`}
          />
        </div>
        <div className="min-w-0">
          <PaymentMethodChart data={paymentMix} />
        </div>
      </div>

      {/* Loyalty Section */}
      {(loyalty.pointsEarned > 0 || loyalty.pointsRedeemed > 0) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Points Earned"
            value={loyalty.pointsEarned.toLocaleString()}
            icon={<Star className="h-4 w-4" />}
          />
          <StatCard
            title="Points Redeemed"
            value={loyalty.pointsRedeemed.toLocaleString()}
            icon={<Award className="h-4 w-4" />}
          />
          <StatCard
            title="Redemption Rate"
            value={`${(loyalty.redemptionRate * 100).toFixed(1)}%`}
            className="sm:col-span-2 lg:col-span-1"
            icon={<ReceiptText className="h-4 w-4" />}
          />
        </div>
      )}

      {/* Tables Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <TopProductsTable products={topProducts} />
        </div>
        <div className="min-w-0">
          <CashierPerformanceTable cashiers={cashierPerformance} />
        </div>
      </div>
    </div>
  )
}
