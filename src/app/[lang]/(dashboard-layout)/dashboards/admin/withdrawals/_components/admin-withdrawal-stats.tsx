"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { getWithdrawalSummary } from "../_lib/queries"
import {
  Clock,
  CheckCircle2,
  Banknote,
  Search,
} from "lucide-react"

import { formatPrice } from "@/lib/format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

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
    return null
  }

  const pendingCount = summary.counts.pending || 0
  const reviewingCount = summary.counts.reviewing || 0
  const approvedCount = summary.counts.approved || 0
  const paidCount = summary.counts.paid || 0
  const _rejectedCount = summary.counts.rejected || 0

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card className="border-yellow-500/20 bg-yellow-50/50 dark:bg-yellow-950/20">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Pending Review
          </CardTitle>
          <Clock className="h-4 w-4 text-yellow-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-yellow-600">
            {pendingCount}
          </div>
          <p className="text-xs text-muted-foreground">
            {formatPrice(summary.pendingAmount)} total
          </p>
        </CardContent>
      </Card>

      <Card className="border-blue-500/20 bg-blue-50/50 dark:bg-blue-950/20">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Being Reviewed
          </CardTitle>
          <Search className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-blue-600">
            {reviewingCount}
          </div>
          <p className="text-xs text-muted-foreground">
            currently under review
          </p>
        </CardContent>
      </Card>

      <Card className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Approved (Awaiting Payment)
          </CardTitle>
          <CheckCircle2 className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">
            {approvedCount}
          </div>
          <p className="text-xs text-muted-foreground">
            {formatPrice(summary.processingAmount)} to pay
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Total Paid Out
          </CardTitle>
          <Banknote className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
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
