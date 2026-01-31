"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  getSellerBenefitsSummary,
  getRecentCompletedOrdersPreview,
} from "../_lib/queries"
import {
  CheckCircle2,
  Clock,
  TrendingUp,
  XCircle,
  Wallet,
} from "lucide-react"

import { formatPrice } from "@/lib/format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

interface BenefitsSummary {
  availableAmount: number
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

export function WithdrawalStats() {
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
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-4" />
            </CardHeader>
            <CardContent>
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
          <p className="text-muted-foreground">
            No benefits data available yet. Complete some orders to start
            earning!
          </p>
        </CardContent>
      </Card>
    )
  }

  const totalEarned =
    summary.availableAmount +
    summary.withdrawnAmount +
    summary.pendingAmount

  return (
    <div className="space-y-6">
      {/* Main stats grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Available for Withdrawal
            </CardTitle>
            <Wallet className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatPrice(summary.availableAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              from {summary.availableCount} delivered orders
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Withdrawal
            </CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {formatPrice(summary.pendingAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {summary.pendingCount} orders awaiting approval
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Withdrawn
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {formatPrice(summary.withdrawnAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {summary.withdrawnCount} orders paid out
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earned</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPrice(totalEarned)}</div>
            <p className="text-xs text-muted-foreground">
              lifetime earnings
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Voided info if any */}
      {summary.voidedCount > 0 && (
        <Card className="border-red-500/20 bg-red-50/50 dark:bg-red-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Voided Benefits
            </CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-red-600">
              {formatPrice(summary.voidedAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              from {summary.voidedCount} returned/cancelled orders
            </p>
          </CardContent>
        </Card>
      )}

      {/* Recent completed orders preview */}
      {recentOrders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              Recent Earnings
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
                  <div className="text-sm font-semibold text-green-600">
                    +{formatPrice(order.benefitAmount)}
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
