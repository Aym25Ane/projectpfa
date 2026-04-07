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
  periodLabel: string
  locale: string
  dictionary: {
    comparisonLabel: string
    grossRevenue: string
    netRevenue: string
    afterReturns: string
    totalSales: string
    grossProfit: string
    revenueMinusCost: string
    itemsSold: string
    uniqueCustomers: string
    registeredCustomers: string
    returns: string
    noReturns: string
    discountsGiven: string
    salesWithDiscount: string
    outstandingLoansTitle: string
    outstandingLoansDescription: string
    totalOutstanding: string
    returnsInPeriod: string
    returnsDescription: string
    lostRevenue: string
    salesActivityTitle: string
    paymentMethodsTitle: string
    noDataAvailable: string
    topSellingProductsTitle: string
    noSalesData: string
    productLabel: string
    qtyLabel: string
    revenueLabel: string
    cashierPerformanceTitle: string
    cashierLabel: string
    avgBasketLabel: string
    returnLabel: string
    returnPluralSuffix: string
    pointsEarned: string
    pointsRedeemed: string
    redemptionRate: string
    paymentLabels: Record<string, string>
    chartSalesMetricLabel: string
    chartRevenueMetricLabel: string
  }
}

export function POSSalesStatsDashboard({
  stats,
  periodLabel,
  locale,
  dictionary,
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
          title={dictionary.grossRevenue}
          value={formatCurrency(summary.revenue.value)}
          change={summary.revenue.change}
          subtitle={summary.comparisonLabel}
          comparisonLabel={dictionary.comparisonLabel}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatCard
          title={dictionary.netRevenue}
          value={formatCurrency(summary.netRevenue.value)}
          change={summary.netRevenue.change}
          subtitle={dictionary.afterReturns}
          comparisonLabel={dictionary.comparisonLabel}
          icon={<TrendingDown className="h-4 w-4" />}
        />
        <StatCard
          title={dictionary.totalSales}
          value={summary.sales.value.toLocaleString()}
          change={summary.sales.change}
          subtitle={summary.comparisonLabel}
          comparisonLabel={dictionary.comparisonLabel}
          icon={<ShoppingCart className="h-4 w-4" />}
        />
        <StatCard
          title={dictionary.grossProfit}
          value={formatCurrency(summary.grossProfit.value)}
          change={summary.grossProfit.change}
          subtitle={dictionary.revenueMinusCost}
          comparisonLabel={dictionary.comparisonLabel}
          icon={<TrendingDown className="h-4 w-4" />}
          valueClassName={
            summary.grossProfit.value >= 0 ? "text-green-600" : "text-red-600"
          }
        />
      </div>

      {/* Secondary Metrics - Items & Customers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={dictionary.itemsSold}
          value={itemsSold.toLocaleString()}
          icon={<Package className="h-4 w-4" />}
        />
        <StatCard
          title={dictionary.uniqueCustomers}
          value={uniqueCustomers.toLocaleString()}
          subtitle={dictionary.registeredCustomers}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title={dictionary.returns}
          value={summary.returns.count.toLocaleString()}
          subtitle={
            summary.returns.amount > 0
              ? formatCurrency(summary.returns.amount)
              : dictionary.noReturns
          }
          icon={<RefreshCcw className="h-4 w-4" />}
        />
        <StatCard
          title={dictionary.discountsGiven}
          value={formatCurrency(summary.discounts.totalAmount)}
          subtitle={dictionary.salesWithDiscount.replace(
            "{count}",
            summary.discounts.salesWithDiscount.toString()
          )}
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
                {dictionary.outstandingLoansTitle}
              </p>
              <p className="text-sm text-orange-700 dark:text-orange-300">
                {dictionary.outstandingLoansDescription
                  .replace("{count}", summary.outstandingLoans.count.toString())
                  .replace(
                    "{amount}",
                    formatCurrency(summary.outstandingLoans.amount)
                  )}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-2xl font-bold text-orange-800 dark:text-orange-200">
                {formatCurrency(summary.outstandingLoans.amount)}
              </p>
              <p className="text-xs text-orange-600">
                {dictionary.totalOutstanding}
              </p>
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
                {dictionary.returnsInPeriod.replace("{period}", periodLabel)}
              </p>
              <p className="text-sm text-red-700 dark:text-red-300">
                {dictionary.returnsDescription
                  .replace("{count}", summary.returns.count.toString())
                  .replace("{amount}", formatCurrency(summary.returns.amount))
                  .replace("{lostRevenue}", dictionary.lostRevenue)}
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
            title={dictionary.salesActivityTitle.replace(
              "{period}",
              periodLabel
            )}
            salesLabel={dictionary.chartSalesMetricLabel}
            revenueLabel={dictionary.chartRevenueMetricLabel}
            locale={locale}
          />
        </div>
        <div className="min-w-0">
          <PaymentMethodChart
            data={paymentMix}
            title={dictionary.paymentMethodsTitle}
            emptyLabel={dictionary.noDataAvailable}
            paymentLabels={dictionary.paymentLabels}
          />
        </div>
      </div>

      {/* Loyalty Section */}
      {(loyalty.pointsEarned > 0 || loyalty.pointsRedeemed > 0) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title={dictionary.pointsEarned}
            value={loyalty.pointsEarned.toLocaleString()}
            icon={<Star className="h-4 w-4" />}
          />
          <StatCard
            title={dictionary.pointsRedeemed}
            value={loyalty.pointsRedeemed.toLocaleString()}
            icon={<Award className="h-4 w-4" />}
          />
          <StatCard
            title={dictionary.redemptionRate}
            value={`${(loyalty.redemptionRate * 100).toFixed(1)}%`}
            className="sm:col-span-2 lg:col-span-1"
            icon={<ReceiptText className="h-4 w-4" />}
          />
        </div>
      )}

      {/* Tables Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <TopProductsTable
            products={topProducts}
            title={dictionary.topSellingProductsTitle}
            emptyLabel={dictionary.noSalesData}
            productLabel={dictionary.productLabel}
            qtyLabel={dictionary.qtyLabel}
            revenueLabel={dictionary.revenueLabel}
          />
        </div>
        <div className="min-w-0">
          <CashierPerformanceTable
            cashiers={cashierPerformance}
            title={dictionary.cashierPerformanceTitle}
            emptyLabel={dictionary.noDataAvailable}
            cashierLabel={dictionary.cashierLabel}
            salesLabel={dictionary.totalSales}
            avgBasketLabel={dictionary.avgBasketLabel}
            revenueLabel={dictionary.revenueLabel}
            returnSingularLabel={dictionary.returnLabel}
            returnPluralSuffix={dictionary.returnPluralSuffix}
          />
        </div>
      </div>
    </div>
  )
}
