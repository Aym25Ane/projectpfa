"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { CheckCircle2, Clock, TrendingUp, Wallet, XCircle } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"

import { formatPrice } from "@/lib/format"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getRecentCompletedOrdersPreview,
  getSellerBenefitsSummary,
} from "../_lib/queries"

interface BenefitsSummary {
  availableAmount: number
  grossAvailableAmount: number
  liabilityDeductionAmount: number
  liabilityCount: number
  availableCount: number
  withdrawnAmount: number
  withdrawnCount: number
  pendingAmount: number
  pendingCount: number
  voidedAmount: number
  voidedCount: number
}

interface RecentOrder {
  orderNumber: string
  benefitAmount: number
  completedAt: Date | null
}

interface WithdrawalStatsProps {
  dictionary: DictionaryType
}

export function WithdrawalStats({ dictionary }: WithdrawalStatsProps) {
  const t = dictionary.sellerDashboard.withdrawals
  const [summary, setSummary] = useState<BenefitsSummary | null>(null)
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      try {
        const [summaryResult, recentResult] = await Promise.all([
          getSellerBenefitsSummary(),
          getRecentCompletedOrdersPreview({ limit: 5 }),
        ])

        if (summaryResult) {
          setSummary(summaryResult)
        }

        if (recentResult && recentResult.length > 0) {
          setRecentOrders(recentResult)
        }
      } catch (error) {
        console.error("Failed to fetch withdrawal stats:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [])

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-4" />
            </CardHeader>
            <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="mt-1 h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (!summary) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <p className="text-muted-foreground">{t.stats.noDataMessage}</p>
        </CardContent>
      </Card>
    )
  }

  const totalEarned =
    summary.grossAvailableAmount +
    summary.withdrawnAmount +
    summary.pendingAmount

  return (
    <div className="space-y-6">
      {/* Main stats grid */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Card className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {t.stats.availableForWithdrawal}
            </CardTitle>
            <Wallet className="h-3 w-3 text-green-600 sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-lg font-bold text-green-600 sm:text-2xl">
              {formatPrice(summary.availableAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {t.stats.fromDeliveredOrders.replace(
                "{count}",
                String(summary.availableCount)
              )}
            </p>
            {summary.liabilityDeductionAmount > 0 ? (
              <p className="text-xs text-red-600">
                {(
                  t.stats.liabilityDeduction ??
                  "Liability deduction ({count}): -{amount}"
                )
                  .replace("{count}", String(summary.liabilityCount))
                  .replace(
                    "{amount}",
                    formatPrice(summary.liabilityDeductionAmount)
                  )}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {t.stats.pendingWithdrawal}
            </CardTitle>
            <Clock className="h-3 w-3 text-yellow-600 sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-lg font-bold text-yellow-600 sm:text-2xl">
              {formatPrice(summary.pendingAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {t.stats.ordersAwaitingApproval.replace(
                "{count}",
                String(summary.pendingCount)
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {t.stats.totalWithdrawn}
            </CardTitle>
            <CheckCircle2 className="h-3 w-3 text-blue-600 sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-lg font-bold text-blue-600 sm:text-2xl">
              {formatPrice(summary.withdrawnAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {t.stats.ordersPaidOut.replace(
                "{count}",
                String(summary.withdrawnCount)
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {t.stats.totalEarned}
            </CardTitle>
            <TrendingUp className="h-3 w-3 text-muted-foreground sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-lg font-bold sm:text-2xl">
              {formatPrice(totalEarned)}
            </div>
            <p className="text-xs text-muted-foreground">
              {t.stats.lifetimeEarnings}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Voided info if any */}
      {summary.voidedCount > 0 && (
        <Card className="border-red-500/20 bg-red-50/50 dark:bg-red-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t.stats.voidedBenefits}
            </CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-red-600">
              {formatPrice(summary.voidedAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {t.stats.fromReturnedOrders.replace(
                "{count}",
                String(summary.voidedCount)
              )}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Recent completed orders preview */}
      {recentOrders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              {t.stats.recentEarnings}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <div
                  key={order.orderNumber}
                  className="flex items-center justify-between border-b pb-2 last:border-b-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      {order.completedAt
                        ? new Date(order.completedAt).toLocaleDateString()
                        : ""}
                    </p>
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      order.benefitAmount < 0
                        ? "text-red-600"
                        : "text-green-600"
                    }`}
                  >
                    {order.benefitAmount < 0 ? "" : "+"}
                    {formatPrice(order.benefitAmount)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
