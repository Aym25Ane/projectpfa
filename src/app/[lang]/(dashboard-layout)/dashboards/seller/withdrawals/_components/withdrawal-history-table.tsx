"use client"

import * as React from "react"
import { useCallback, useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Ban,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Search,
  Wallet,
  XCircle,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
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
import {
  cancelWithdrawalRequest,
  getSellerWithdrawals,
  getWithdrawalDetails,
} from "../_lib/actions"
import { RequestWithdrawalDialog } from "./request-withdrawal-dialog"

interface WithdrawalBenefit {
  id: string
  benefitAmount: number
  totalRevenue: number
  totalCostPrice: number
  deliveryFee: number
  isVoided: boolean
  order: {
    id: number
    orderNumber: string
    totalPrice: number
    deliveryFeeAmount: number
    status: string
    createdAt: Date
    customer: {
      name: string | null
      phone: string
    } | null
    fulfillmentWarehouse: {
      name: string
      city: string | null
    } | null
    orderItems?: {
      id: number
      quantity: number
      price: number
      totalPrice: number
      productVariantAssignment: {
        product: { name: string }
        productVariant: { name: string; sku: string | null } | null
      }
    }[]
  }
}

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
  liabilityCharges?: Array<{
    id: string
    amount: number
    status: string
    reason: string
    order: { orderNumber: string }
  }>
}

const statusVariants: Record<
  string,
  {
    variant: "default" | "secondary" | "destructive" | "outline"
    icon: React.ElementType
  }
> = {
  PENDING: { variant: "secondary", icon: Clock },
  REVIEWING: { variant: "secondary", icon: Search },
  APPROVED: { variant: "default", icon: CheckCircle2 },
  PROCESSING: { variant: "default", icon: Loader2 },
  PAID: { variant: "default", icon: Banknote },
  REJECTED: { variant: "destructive", icon: XCircle },
  CANCELLED: { variant: "outline", icon: Ban },
}

interface WithdrawalHistoryTableProps {
  dictionary: DictionaryType
  availableAmount: number
  grossAvailableAmount: number
  liabilityDeductionAmount: number
  liabilityCount: number
  availableCount: number
}

export function WithdrawalHistoryTable({
  dictionary,
  availableAmount,
  grossAvailableAmount,
  liabilityDeductionAmount,
  liabilityCount,
  availableCount,
}: WithdrawalHistoryTableProps) {
  const t = dictionary.sellerDashboard.withdrawals
  const params = useParams()
  const locale = params.lang as LocaleType
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [expandedData, setExpandedData] = useState<
    Record<string, WithdrawalBenefit[]>
  >({})
  const [loadingExpand, setLoadingExpand] = useState<Set<string>>(new Set())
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
      toast.error(t.history.loadError)
    } finally {
      setIsLoading(false)
    }
    // Also clear expanded data so it refetches with fresh details
    setExpandedRows(new Set())
    setExpandedData({})
  }, [page, availableCount])

  useEffect(() => {
    fetchWithdrawals()
  }, [fetchWithdrawals])

  const toggleRow = async (withdrawalId: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(withdrawalId)) {
      newExpanded.delete(withdrawalId)
      setExpandedRows(newExpanded)
      return
    }
    newExpanded.add(withdrawalId)
    setExpandedRows(newExpanded)

    // Load detail data if not already loaded
    if (!expandedData[withdrawalId]) {
      setLoadingExpand((prev) => new Set(prev).add(withdrawalId))
      try {
        const result = (await getWithdrawalDetails(withdrawalId)) as any
        if (result.success && result.data) {
          setExpandedData((prev) => ({
            ...prev,
            [withdrawalId]: (result.data.benefits ?? []) as WithdrawalBenefit[],
          }))
        }
      } catch (error) {
        console.error("Failed to load withdrawal details:", error)
      } finally {
        setLoadingExpand((prev) => {
          const next = new Set(prev)
          next.delete(withdrawalId)
          return next
        })
      }
    }
  }

  const handleCancel = async () => {
    if (!selectedWithdrawal) return

    setCancellingId(selectedWithdrawal.id)
    try {
      const result = await cancelWithdrawalRequest({
        withdrawalId: selectedWithdrawal.id,
      })

      if (result.success) {
        toast.success(t.detail.cancelSuccess)
        router.refresh()
      } else {
        toast.error(result.error || t.history.cancelError)
      }
    } catch (error) {
      console.error("Failed to cancel withdrawal:", error)
      toast.error(t.history.cancelError)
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
      <Card className="w-full">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (withdrawals.length === 0) {
    return (
      <Card className="w-full">
        <CardContent className="flex flex-col items-center justify-center gap-4 py-12">
          <Banknote className="h-12 w-12 text-muted-foreground" />
          <div className="text-center">
            <h3 className="text-lg font-semibold">
              {t.history.empty.noRequests}
            </h3>
            <p className="text-muted-foreground">
              {t.history.empty.noRequestsDescription}
            </p>
          </div>
          <RequestWithdrawalDialog
            availableAmount={availableAmount}
            grossAvailableAmount={grossAvailableAmount}
            liabilityDeductionAmount={liabilityDeductionAmount}
            liabilityCount={liabilityCount}
            availableCount={availableCount}
            dictionary={dictionary}
          >
            <Button disabled={availableCount === 0}>
              <Wallet className="mr-2 h-4 w-4" />
              {t.requestNew}
            </Button>
          </RequestWithdrawalDialog>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full border-0 bg-transparent shadow-none">
      <CardHeader className="px-0 pt-0">
        <CardTitle>{t.history.title}</CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 px-0 pb-0">
        <div className="w-full overflow-x-auto rounded-md border">
          <Table className="min-w-[750px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10"></TableHead>
                <TableHead className="min-w-[120px]">
                  {t.history.columns.withdrawalNumber}
                </TableHead>
                <TableHead className="min-w-[100px]">
                  {t.history.columns.status}
                </TableHead>
                <TableHead className="min-w-[70px]">
                  {t.history.columns.orderCount}
                </TableHead>
                <TableHead className="min-w-[120px]">
                  {t.history.columns.requestedAmount}
                </TableHead>
                <TableHead className="min-w-[120px]">
                  {t.history.columns.approvedAmount}
                </TableHead>
                <TableHead className="min-w-[100px]">
                  {t.history.columns.date}
                </TableHead>
                <TableHead className="min-w-[80px] text-right">
                  {t.history.columns.actions}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {withdrawals.map((withdrawal) => {
                const config =
                  statusVariants[withdrawal.status] || statusVariants.PENDING
                const StatusIcon = config.icon
                const statusLabel =
                  t.statuses[withdrawal.status as keyof typeof t.statuses] ??
                  withdrawal.status
                const benefits = expandedData[withdrawal.id]
                const isExpanded = expandedRows.has(withdrawal.id)
                const isLoadingDetails = loadingExpand.has(withdrawal.id)

                return (
                  <React.Fragment key={withdrawal.id}>
                    <TableRow className="cursor-pointer hover:bg-muted/50">
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => toggleRow(withdrawal.id)}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell
                        className="font-medium"
                        onClick={() => toggleRow(withdrawal.id)}
                      >
                        {withdrawal.withdrawalNumber}
                      </TableCell>
                      <TableCell onClick={() => toggleRow(withdrawal.id)}>
                        <Badge variant={config.variant} className="gap-1">
                          <StatusIcon className="h-3 w-3" />
                          {statusLabel}
                        </Badge>
                      </TableCell>
                      <TableCell onClick={() => toggleRow(withdrawal.id)}>
                        {withdrawal.orderCount}
                      </TableCell>
                      <TableCell onClick={() => toggleRow(withdrawal.id)}>
                        {formatPrice(withdrawal.requestedAmount)}
                      </TableCell>
                      <TableCell onClick={() => toggleRow(withdrawal.id)}>
                        {withdrawal.approvedAmount !== null
                          ? formatPrice(withdrawal.approvedAmount)
                          : "-"}
                      </TableCell>
                      <TableCell onClick={() => toggleRow(withdrawal.id)}>
                        {new Date(withdrawal.requestedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              {t.history.actions}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleViewDetails(withdrawal.id)}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              {t.history.viewDetails}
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
                                {t.detail.cancelRequest}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>

                    {/* Expanded row with order details */}
                    {isExpanded && (
                      <TableRow>
                        <TableCell colSpan={8} className="bg-muted/30 p-4">
                          {isLoadingDetails ? (
                            <div className="flex items-center justify-center py-4">
                              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                          ) : benefits && benefits.length > 0 ? (
                            <div className="space-y-2">
                              <h4 className="text-sm font-medium">
                                {t.detail.includedOrders.replace(
                                  "{count}",
                                  String(benefits.length)
                                )}
                              </h4>
                              <div className="w-full overflow-x-auto rounded-md border bg-background">
                                <Table className="min-w-[900px]">
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead className="min-w-[120px]">
                                        {t.detail.columns.order}
                                      </TableHead>
                                      <TableHead className="min-w-[130px]">
                                        {t.detail.columns.customer}
                                      </TableHead>
                                      <TableHead className="min-w-[180px]">
                                        Items
                                      </TableHead>
                                      <TableHead className="min-w-[100px]">
                                        {t.detail.columns.orderTotal}
                                      </TableHead>
                                      <TableHead className="min-w-[110px]">
                                        Original Price
                                      </TableHead>
                                      <TableHead className="min-w-[100px]">
                                        {t.detail.columns.deliveryFee}
                                      </TableHead>
                                      <TableHead className="min-w-[100px] text-right">
                                        {t.detail.columns.yourBenefit}
                                      </TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {benefits
                                      .filter((b) => !b.isVoided)
                                      .map((benefit) => (
                                        <TableRow key={benefit.id}>
                                          <TableCell>
                                            <Button
                                              variant="link"
                                              size="sm"
                                              className="h-auto p-0 font-medium"
                                              onClick={() =>
                                                router.push(
                                                  ensureLocalizedPathname(
                                                    `/dashboards/seller/orders/${benefit.order.id}`,
                                                    locale
                                                  )
                                                )
                                              }
                                            >
                                              {benefit.order.orderNumber}
                                            </Button>
                                            <p className="text-xs text-muted-foreground">
                                              {new Date(
                                                benefit.order.createdAt
                                              ).toLocaleDateString()}
                                            </p>
                                          </TableCell>
                                          <TableCell>
                                            <div>
                                              <p className="text-sm">
                                                {benefit.order.customer?.name ||
                                                  "N/A"}
                                              </p>
                                              <p className="text-xs text-muted-foreground">
                                                {benefit.order.customer
                                                  ?.phone || ""}
                                              </p>
                                            </div>
                                          </TableCell>
                                          <TableCell>
                                            <div className="whitespace-nowrap">
                                              {benefit.order.orderItems?.map(
                                                (item) => (
                                                  <div
                                                    key={item.id}
                                                    className="text-sm"
                                                  >
                                                    <span className="font-medium">
                                                      ●{" "}
                                                      {
                                                        item
                                                          .productVariantAssignment
                                                          ?.product?.name
                                                      }
                                                    </span>
                                                    <span className="text-muted-foreground">
                                                      {" "}
                                                      ({item.quantity} /{" "}
                                                      {item
                                                        .productVariantAssignment
                                                        ?.productVariant
                                                        ?.name ?? "-"}
                                                      )
                                                    </span>
                                                  </div>
                                                )
                                              ) ?? (
                                                <span className="text-xs text-muted-foreground">
                                                  -
                                                </span>
                                              )}
                                            </div>
                                          </TableCell>
                                          <TableCell>
                                            {formatPrice(benefit.totalRevenue)}
                                          </TableCell>
                                          <TableCell>
                                            {formatPrice(
                                              benefit.totalCostPrice
                                            )}
                                          </TableCell>
                                          <TableCell>
                                            {formatPrice(benefit.deliveryFee)}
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

                                    {/* Voided benefits */}
                                    {benefits
                                      .filter((b) => b.isVoided)
                                      .map((benefit) => (
                                        <TableRow
                                          key={benefit.id}
                                          className="opacity-50"
                                        >
                                          <TableCell>
                                            <p className="font-medium line-through">
                                              {benefit.order.orderNumber}
                                            </p>
                                            <Badge
                                              variant="destructive"
                                              className="text-xs"
                                            >
                                              {t.detail.voided}
                                            </Badge>
                                          </TableCell>
                                          <TableCell>
                                            {benefit.order.customer?.name ||
                                              "N/A"}
                                          </TableCell>
                                          <TableCell>-</TableCell>
                                          <TableCell>-</TableCell>
                                          <TableCell>-</TableCell>
                                          <TableCell>-</TableCell>
                                          <TableCell className="text-right text-red-500 line-through">
                                            {formatPrice(benefit.benefitAmount)}
                                          </TableCell>
                                        </TableRow>
                                      ))}

                                    {/* Sum row */}
                                    {(() => {
                                      const nonVoided = benefits.filter(
                                        (b) => !b.isVoided
                                      )
                                      const sumRevenue = nonVoided.reduce(
                                        (s, b) => s + b.totalRevenue,
                                        0
                                      )
                                      const sumCost = nonVoided.reduce(
                                        (s, b) => s + b.totalCostPrice,
                                        0
                                      )
                                      const sumDelivery = nonVoided.reduce(
                                        (s, b) => s + b.deliveryFee,
                                        0
                                      )
                                      const sumBenefit = nonVoided.reduce(
                                        (s, b) => s + b.benefitAmount,
                                        0
                                      )
                                      return (
                                        <TableRow className="bg-muted/50 font-semibold">
                                          <TableCell colSpan={3}>
                                            Total ({nonVoided.length} orders)
                                          </TableCell>
                                          <TableCell>
                                            {formatPrice(sumRevenue)}
                                          </TableCell>
                                          <TableCell>
                                            {formatPrice(sumCost)}
                                          </TableCell>
                                          <TableCell>
                                            {formatPrice(sumDelivery)}
                                          </TableCell>
                                          <TableCell
                                            className={`text-right ${
                                              sumBenefit < 0
                                                ? "text-red-600"
                                                : "text-green-600"
                                            }`}
                                          >
                                            {formatPrice(sumBenefit)}
                                          </TableCell>
                                        </TableRow>
                                      )
                                    })()}
                                  </TableBody>
                                </Table>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground text-center py-4">
                              No order details available.
                            </p>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
            <div className="text-sm text-muted-foreground">
              {t.history.pagination.pageOf
                .replace("{page}", String(page))
                .replace("{total}", String(totalPages))}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1 || isLoading}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                {t.history.pagination.previous}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page === totalPages || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                {t.history.pagination.next}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Cancel confirmation dialog */}
        <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.history.cancelDialog.title}</DialogTitle>
              <DialogDescription>
                {t.history.cancelDialog.description.replace(
                  "{number}",
                  selectedWithdrawal?.withdrawalNumber ?? ""
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowCancelDialog(false)}
              >
                {t.history.cancelDialog.keepRequest}
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancel}
                disabled={cancellingId !== null}
              >
                {cancellingId ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t.detail.cancelling}
                  </>
                ) : (
                  t.detail.cancelRequest
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
