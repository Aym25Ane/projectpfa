"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { Banknote, CheckCircle2, Clock, Search } from "lucide-react"

import { formatPrice } from "@/lib/format"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getWithdrawalSummary } from "../_lib/queries"

interface SummaryData {
  counts: Record<string, number>
  pendingAmount: number
  processingAmount: number
  totalPaidAmount: number
}

export function AdminWithdrawalStats() {
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      try {
        const result = await getWithdrawalSummary()
        if (result.success && result.data) {
          setSummary(result.data)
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
    return null
  }

  const pendingCount = summary.counts.pending || 0
  const reviewingCount = summary.counts.reviewing || 0
  const approvedCount = summary.counts.approved || 0
  const paidCount = summary.counts.paid || 0
  const _rejectedCount = summary.counts.rejected || 0

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      <Card className="border-yellow-500/20 bg-yellow-50/50 dark:bg-yellow-950/20">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
          <CardTitle className="text-xs font-medium sm:text-sm">
            Pending Review
          </CardTitle>
          <Clock className="h-3 w-3 text-yellow-600 sm:h-4 sm:w-4" />
        </CardHeader>
        <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
          <div className="text-lg font-bold text-yellow-600 sm:text-2xl">
            {pendingCount}
          </div>
          <p className="text-xs text-muted-foreground">
            {formatPrice(summary.pendingAmount)} total
          </p>
        </CardContent>
      </Card>

      <Card className="border-blue-500/20 bg-blue-50/50 dark:bg-blue-950/20">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
          <CardTitle className="text-xs font-medium sm:text-sm">
            Being Reviewed
          </CardTitle>
          <Search className="h-3 w-3 text-blue-600 sm:h-4 sm:w-4" />
        </CardHeader>
        <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
          <div className="text-lg font-bold text-blue-600 sm:text-2xl">
            {reviewingCount}
          </div>
          <p className="text-xs text-muted-foreground">
            currently under review
          </p>
        </CardContent>
      </Card>

      <Card className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
          <CardTitle className="text-xs font-medium sm:text-sm">
            Approved (Awaiting Payment)
          </CardTitle>
          <CheckCircle2 className="h-3 w-3 text-green-600 sm:h-4 sm:w-4" />
        </CardHeader>
        <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
          <div className="text-lg font-bold text-green-600 sm:text-2xl">
            {approvedCount}
          </div>
          <p className="text-xs text-muted-foreground">
            {formatPrice(summary.processingAmount)} to pay
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2 sm:p-6 sm:pb-2">
          <CardTitle className="text-xs font-medium sm:text-sm">
            Total Paid Out
          </CardTitle>
          <Banknote className="h-3 w-3 text-muted-foreground sm:h-4 sm:w-4" />
        </CardHeader>
        <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
          <div className="truncate text-lg font-bold sm:text-2xl">
            {formatPrice(summary.totalPaidAmount)}
          </div>
          <p className="text-xs text-muted-foreground">
            across {paidCount} withdrawals
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
