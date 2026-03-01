"use client"

import * as React from "react"
import { useCallback, useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Ban,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Search,
  XCircle,
} from "lucide-react"

import type { LocaleType } from "@/types"

import { formatPrice } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cancelWithdrawalRequest, getSellerWithdrawals } from "../_lib/actions"

interface Withdrawal {
  id: string
  withdrawalNumber: string
  status: string
  requestedAmount: number
  approvedAmount: number | null
  orderCount: number
  requestedAt: Date
  approvedAt: Date | null
  paidAt: Date | null
  rejectionReason: string | null
  sellerNotes: string | null
}

const statusConfig: Record<
  string,
  {
    label: string
    variant: "default" | "secondary" | "destructive" | "outline"
    icon: React.ElementType
  }
> = {
  PENDING: { label: "Pending", variant: "secondary", icon: Clock },
  REVIEWING: { label: "Under Review", variant: "secondary", icon: Search },
  APPROVED: { label: "Approved", variant: "default", icon: CheckCircle2 },
  PROCESSING: { label: "Processing", variant: "default", icon: Loader2 },
  PAID: { label: "Paid", variant: "default", icon: Banknote },
  REJECTED: { label: "Rejected", variant: "destructive", icon: XCircle },
  CANCELLED: { label: "Cancelled", variant: "outline", icon: Ban },
}

export function WithdrawalHistoryTable() {
  const params = useParams()
  const locale = params.lang as LocaleType
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [showCancelDialog, setShowCancelDialog] = useState(false)
  const [selectedWithdrawal, setSelectedWithdrawal] =
    useState<Withdrawal | null>(null)
  const limit = 10

  const fetchWithdrawals = useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await getSellerWithdrawals({ page, limit })
      if (result.success && result.data) {
        setWithdrawals(result.data.withdrawals)
        setTotalPages(result.data.pagination.totalPages)
      }
    } catch (error) {
      console.error("Failed to fetch withdrawals:", error)
      toast.error("Failed to load withdrawal history")
    } finally {
      setIsLoading(false)
    }
  }, [page])

  useEffect(() => {
    fetchWithdrawals()
  }, [fetchWithdrawals])

  const handleCancel = async () => {
    if (!selectedWithdrawal) return

    setCancellingId(selectedWithdrawal.id)
    try {
      const result = await cancelWithdrawalRequest({
        withdrawalId: selectedWithdrawal.id,
      })

      if (result.success) {
        toast.success("Withdrawal request cancelled")
        fetchWithdrawals()
      } else {
        toast.error(result.error || "Failed to cancel withdrawal")
      }
    } catch (error) {
      console.error("Failed to cancel withdrawal:", error)
      toast.error("Failed to cancel withdrawal")
    } finally {
      setCancellingId(null)
      setShowCancelDialog(false)
      setSelectedWithdrawal(null)
    }
  }

  const handleViewDetails = (id: string) => {
    router.push(
      ensureLocalizedPathname(`/dashboards/seller/withdrawals/${id}`, locale)
    )
  }

  if (isLoading && withdrawals.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (withdrawals.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-4 py-12">
          <Banknote className="h-12 w-12 text-muted-foreground" />
          <div className="text-center">
            <h3 className="text-lg font-semibold">No Withdrawal Requests</h3>
            <p className="text-muted-foreground">
              You haven&apos;t made any withdrawal requests yet.
            </p>
          </div>
          <Button
            onClick={() =>
              router.push(
                ensureLocalizedPathname(
                  "/dashboards/seller/withdrawals/new",
                  locale
                )
              )
            }
          >
            Request Withdrawal
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Withdrawal History</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request #</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Approved</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {withdrawals.map((withdrawal) => {
                const config =
                  statusConfig[withdrawal.status] || statusConfig.PENDING
                const StatusIcon = config.icon

                return (
                  <TableRow key={withdrawal.id}>
                    <TableCell className="font-medium">
                      {withdrawal.withdrawalNumber}
                    </TableCell>
                    <TableCell>
                      <Badge variant={config.variant} className="gap-1">
                        <StatusIcon className="h-3 w-3" />
                        {config.label}
                      </Badge>
                    </TableCell>
                    <TableCell>{withdrawal.orderCount}</TableCell>
                    <TableCell>
                      {formatPrice(withdrawal.requestedAmount)}
                    </TableCell>
                    <TableCell>
                      {withdrawal.approvedAmount !== null
                        ? formatPrice(withdrawal.approvedAmount)
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {new Date(withdrawal.requestedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            Actions
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => handleViewDetails(withdrawal.id)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          {["PENDING", "REVIEWING"].includes(
                            withdrawal.status
                          ) && (
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => {
                                setSelectedWithdrawal(withdrawal)
                                setShowCancelDialog(true)
                              }}
                            >
                              <Ban className="mr-2 h-4 w-4" />
                              Cancel Request
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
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

        {/* Cancel confirmation dialog */}
        <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cancel Withdrawal Request?</DialogTitle>
              <DialogDescription>
                Are you sure you want to cancel withdrawal request{" "}
                <strong>{selectedWithdrawal?.withdrawalNumber}</strong>? The
                benefits will be returned to your available balance.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowCancelDialog(false)}
              >
                Keep Request
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancel}
                disabled={cancellingId !== null}
              >
                {cancellingId ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Cancelling...
                  </>
                ) : (
                  "Cancel Request"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
