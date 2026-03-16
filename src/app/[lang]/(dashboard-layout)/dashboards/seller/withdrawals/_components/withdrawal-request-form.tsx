"use client"

import * as React from "react"
import { useCallback, useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Wallet,
} from "lucide-react"

import type { LocaleType } from "@/types"

import { formatPrice } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { createWithdrawalRequest } from "../_lib/actions"
import {
  getAvailableBenefitsForWithdrawal,
  getSellerBenefitsSummary,
} from "../_lib/queries"

interface Benefit {
  id: string
  orderId: number
  benefitAmount: number
  completedAt: Date | null
  order: {
    orderNumber: string
    totalPrice: number
    deliveryFeeAmount: number
    status: string
    customer: {
      name: string | null
    } | null
  }
}

interface BenefitsSummary {
  availableAmount: number
  availableCount: number
}

export function WithdrawalRequestForm() {
  const params = useParams()
  const locale = params.lang as LocaleType
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [benefits, setBenefits] = useState<Benefit[]>([])
  const [summary, setSummary] = useState<BenefitsSummary | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState("")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const limit = 20

  const fetchBenefits = useCallback(async () => {
    setIsLoading(true)
    try {
      const [benefitsResult, summaryResult] = await Promise.all([
        getAvailableBenefitsForWithdrawal({ page, limit }),
        getSellerBenefitsSummary(),
      ])

      if (benefitsResult) {
        setBenefits(benefitsResult.benefits)
        setTotalPages(benefitsResult.pagination.totalPages)
      }

      if (summaryResult) {
        setSummary({
          availableAmount: summaryResult.availableAmount,
          availableCount: summaryResult.availableCount,
        })
      }
    } catch (error) {
      console.error("Failed to fetch benefits:", error)
      toast.error("Failed to load available benefits")
    } finally {
      setIsLoading(false)
    }
  }, [page])

  useEffect(() => {
    fetchBenefits()
  }, [fetchBenefits])

  const handleSelectAll = () => {
    if (selectedIds.size === benefits.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(benefits.map((b) => b.id)))
    }
  }

  const handleSelectBenefit = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const selectedAmount = benefits
    .filter((b) => selectedIds.has(b.id))
    .reduce((sum, b) => sum + b.benefitAmount, 0)

  const handleSubmit = async () => {
    if (selectedIds.size === 0) {
      toast.error("Please select at least one order")
      return
    }

    setIsSubmitting(true)
    try {
      const result = await createWithdrawalRequest({
        benefitIds: Array.from(selectedIds),
        notes: notes.trim() || undefined,
      })

      if (result.success) {
        toast.success("Withdrawal request submitted successfully")
        router.push(
          ensureLocalizedPathname("/dashboards/seller/withdrawals", locale)
        )
        router.refresh()
      } else {
        toast.error(result.error || "Failed to create withdrawal request")
      }
    } catch (error) {
      console.error("Failed to create withdrawal:", error)
      toast.error("Failed to create withdrawal request")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading && benefits.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (!summary || summary.availableCount === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-4 py-12">
          <Wallet className="h-12 w-12 text-muted-foreground" />
          <div className="text-center">
            <h3 className="text-lg font-semibold">No Available Benefits</h3>
            <p className="text-muted-foreground">
              Complete some orders to start earning benefits that can be
              withdrawn.
            </p>
          </div>
          <Button variant="outline" onClick={() => router.back()}>
            Go Back
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Summary card */}
      <Card className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Available for Withdrawal
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-3xl font-bold text-green-600">
                {formatPrice(summary.availableAmount)}
              </div>
              <p className="text-sm text-muted-foreground">
                from {summary.availableCount} delivered orders
              </p>
            </div>
            {selectedIds.size > 0 && (
              <div className="text-right">
                <div className="text-sm text-muted-foreground">
                  Selected Amount
                </div>
                <div className="text-xl font-semibold text-primary">
                  {formatPrice(selectedAmount)}
                </div>
                <div className="text-xs text-muted-foreground">
                  {selectedIds.size} orders selected
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Benefits table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Select Orders for Withdrawal</CardTitle>
          <Button variant="outline" size="sm" onClick={handleSelectAll}>
            {selectedIds.size === benefits.length
              ? "Deselect All"
              : "Select All on Page"}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        benefits.length > 0 &&
                        selectedIds.size === benefits.length
                      }
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Order Total</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead className="text-right">Your Benefit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {benefits.map((benefit) => (
                  <TableRow
                    key={benefit.id}
                    className={selectedIds.has(benefit.id) ? "bg-muted/50" : ""}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(benefit.id)}
                        onCheckedChange={() => handleSelectBenefit(benefit.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {benefit.order.orderNumber}
                    </TableCell>
                    <TableCell>
                      {benefit.order.customer?.name || "N/A"}
                    </TableCell>
                    <TableCell>
                      {formatPrice(benefit.order.totalPrice)}
                    </TableCell>
                    <TableCell>
                      {benefit.completedAt
                        ? new Date(benefit.completedAt).toLocaleDateString()
                        : "-"}
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold ${
                        benefit.benefitAmount < 0
                          ? "text-red-600"
                          : "text-green-600"
                      }`}
                    >
                      {formatPrice(benefit.benefitAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1 || isLoading}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === totalPages || isLoading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notes and submit */}
      <Card>
        <CardHeader>
          <CardTitle>Additional Notes (Optional)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="notes">Notes for Admin</Label>
            <Textarea
              id="notes"
              placeholder="Any special instructions or notes for the admin..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {selectedIds.size > 0 && (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-medium">
                    {selectedIds.size} orders selected •{" "}
                    {formatPrice(selectedAmount)}
                  </span>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => router.back()}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={selectedIds.size === 0 || isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Wallet className="mr-2 h-4 w-4" />
                    Request Withdrawal
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
