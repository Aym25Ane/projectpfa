"use client"

import * as React from "react"
import { useCallback, useEffect, useState, useTransition } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import {
  Ban,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Ellipsis,
  Eye,
  Loader2,
  Loader,
  Search,
  X,
  XCircle,
} from "lucide-react"

import type { LocaleType } from "@/types"

import { formatPrice } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  bulkUpdateWithdrawals,
  getAdminWithdrawalDetails,
  getAdminWithdrawals,
  reviewWithdrawal,
} from "../_lib/actions"

interface Withdrawal {
  id: string
  withdrawalNumber: string
  status: string
  requestedAmount: number
  approvedAmount: number | null
  orderCount: number
  requestedAt: Date
  seller: {
    id: string
    firstName: string | null
    lastName: string | null
    storeName: string | null
    phone: string | null
  }
  _count: {
    benefits: number
  }
}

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

const statusConfig: Record<
  string,
  {
    label: string
    variant: "default" | "secondary" | "destructive" | "outline"
    icon: React.ElementType
  }
> = {
  PENDING: { label: "Pending", variant: "secondary", icon: Clock },
  REVIEWING: { label: "Reviewing", variant: "secondary", icon: Search },
  APPROVED: { label: "Approved", variant: "default", icon: CheckCircle2 },
  PROCESSING: { label: "Processing", variant: "default", icon: Loader2 },
  PAID: { label: "Paid", variant: "default", icon: Banknote },
  REJECTED: { label: "Rejected", variant: "destructive", icon: XCircle },
  CANCELLED: { label: "Cancelled", variant: "outline", icon: Ban },
}

type BulkAction = "approve" | "reject" | "mark_paid"

export function AdminWithdrawalsTable() {
  const router = useRouter()
  const params = useParams()
  const locale = params.lang as LocaleType
  const searchParams = useSearchParams()
  const [isLoading, setIsLoading] = useState(true)
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({})
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [expandedData, setExpandedData] = useState<
    Record<string, WithdrawalBenefit[]>
  >({})
  const [loadingExpand, setLoadingExpand] = useState<Set<string>>(new Set())
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(searchParams.get("status") || "pending")
  const [isBulkPending, startBulkTransition] = useTransition()
  const [currentBulkAction, setCurrentBulkAction] = useState<BulkAction | null>(
    null
  )
  const [isRowActionPending, startRowTransition] = useTransition()
  const limit = 20

  const fetchWithdrawals = useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await getAdminWithdrawals({
        page,
        limit,
        status: status === "all" ? undefined : status,
        search: search || undefined,
      })

      if (result.success && result.data) {
        setWithdrawals(result.data.withdrawals)
        setTotalPages(result.data.pagination.totalPages)
        setStatusCounts(result.data.statusCounts)
      }
    } catch (error) {
      console.error("Failed to fetch withdrawals:", error)
      toast.error("Failed to load withdrawals")
    } finally {
      setIsLoading(false)
    }
  }, [page, status, search])

  useEffect(() => {
    fetchWithdrawals()
  }, [fetchWithdrawals])

  // Clear selection on Escape
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && selectedRows.size > 0) {
        setSelectedRows(new Set())
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [selectedRows.size])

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
        const result = (await getAdminWithdrawalDetails(withdrawalId)) as any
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

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus)
    setPage(1)
    setExpandedRows(new Set())
    setExpandedData({})
    setSelectedRows(new Set())
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchWithdrawals()
  }

  const handleViewDetails = (id: string) => {
    router.push(
      ensureLocalizedPathname(`/dashboards/admin/withdrawals/${id}`, locale)
    )
  }

  const getSellerName = (seller: Withdrawal["seller"]) => {
    if (seller.storeName) return seller.storeName
    if (seller.firstName || seller.lastName) {
      return `${seller.firstName || ""} ${seller.lastName || ""}`.trim()
    }
    return seller.phone || "Unknown"
  }

  // Selection helpers
  const toggleSelectRow = (id: string) => {
    setSelectedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedRows.size === withdrawals.length) {
      setSelectedRows(new Set())
    } else {
      setSelectedRows(new Set(withdrawals.map((w) => w.id)))
    }
  }

  const clearSelection = () => setSelectedRows(new Set())

  // Get selected withdrawals for action validation
  const selectedWithdrawals = withdrawals.filter((w) => selectedRows.has(w.id))
  const canBulkApprove = selectedWithdrawals.some((w) =>
    ["PENDING", "REVIEWING"].includes(w.status)
  )
  const canBulkReject = selectedWithdrawals.some((w) =>
    ["PENDING", "REVIEWING"].includes(w.status)
  )
  const canBulkMarkPaid = selectedWithdrawals.some(
    (w) => w.status === "APPROVED"
  )

  // Bulk action handlers
  const handleBulkAction = (action: BulkAction) => {
    setCurrentBulkAction(action)
    startBulkTransition(async () => {
      const ids = Array.from(selectedRows)
      const result = await bulkUpdateWithdrawals({
        withdrawalIds: ids,
        action,
      })

      if (result.error) {
        toast.error(result.error)
      } else {
        const labels: Record<BulkAction, string> = {
          approve: "approved",
          reject: "rejected",
          mark_paid: "marked as paid",
        }
        toast.success(
          `${result.data?.processed ?? ids.length} withdrawal(s) ${labels[action]}`
        )
      }

      setSelectedRows(new Set())
      setCurrentBulkAction(null)
      fetchWithdrawals()
      router.refresh()
    })
  }

  // Single row action handler
  const handleRowAction = (withdrawalId: string, action: string) => {
    if (action === "view") {
      handleViewDetails(withdrawalId)
      return
    }

    if (
      action === "start_review" ||
      action === "approve" ||
      action === "reject"
    ) {
      startRowTransition(async () => {
        const result = await reviewWithdrawal({
          withdrawalId,
          action: action as "start_review" | "approve" | "reject",
          rejectionReason:
            action === "reject" ? "Rejected via quick action" : undefined,
        })

        if (result.success) {
          const labels: Record<string, string> = {
            start_review: "Review started",
            approve: "Withdrawal approved",
            reject: "Withdrawal rejected",
          }
          toast.success(labels[action] || "Action completed")
          fetchWithdrawals()
          router.refresh()
        } else {
          toast.error(result.error || "Action failed")
        }
      })
      return
    }

    if (action === "mark_paid") {
      startRowTransition(async () => {
        const result = await bulkUpdateWithdrawals({
          withdrawalIds: [withdrawalId],
          action: "mark_paid",
          paymentMethod: "quick_action",
        })

        if (result.error) {
          toast.error(result.error)
        } else {
          toast.success("Withdrawal marked as paid")
          fetchWithdrawals()
          router.refresh()
        }
      })
    }
  }

  const getIsBulkActionPending = (action: BulkAction) =>
    isBulkPending && currentBulkAction === action

  const totalColumns = 9 // checkbox + expand + request# + seller + status + orders + amount + requested + actions

  return (
    <Card className="w-full border-0 bg-transparent shadow-none">
      <CardHeader className="px-0 pt-0">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Withdrawal Requests</CardTitle>
          <form onSubmit={handleSearch} className="flex w-full gap-2 sm:w-auto">
            <Input
              placeholder="Search by number or seller..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-64"
            />
            <Button type="submit" variant="secondary" size="icon">
              <Search className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </CardHeader>
      <CardContent className="min-w-0 px-0 pb-0">
        {/* Status tabs */}
        <Tabs
          value={status}
          onValueChange={handleStatusChange}
          className="mb-4 min-w-0"
        >
          <div className="w-full overflow-x-auto">
            <TabsList className="flex h-auto w-max min-w-full flex-nowrap whitespace-nowrap">
              <TabsTrigger value="all">
                All
                {Object.values(statusCounts).reduce((a, b) => a + b, 0) > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {Object.values(statusCounts).reduce((a, b) => a + b, 0)}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="pending">
                Pending
                {statusCounts.pending > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts.pending}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="reviewing">
                Reviewing
                {statusCounts.reviewing > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts.reviewing}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="approved">
                Approved
                {statusCounts.approved > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts.approved}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="paid">
                Paid
                {statusCounts.paid > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts.paid}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="rejected">
                Rejected
                {statusCounts.rejected > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts.rejected}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="cancelled">
                Cancelled
                {statusCounts.cancelled > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts.cancelled}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>

        {isLoading && withdrawals.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12">
            <Banknote className="h-12 w-12 text-muted-foreground" />
            <div className="text-center">
              <h3 className="text-lg font-semibold">No Withdrawals</h3>
              <p className="text-muted-foreground">
                No withdrawal requests found for this filter.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-md border">
              <Table className="min-w-[800px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={
                          withdrawals.length > 0 &&
                          selectedRows.size === withdrawals.length
                        }
                        onCheckedChange={toggleSelectAll}
                        aria-label="Select all"
                      />
                    </TableHead>
                    <TableHead className="w-10"></TableHead>
                    <TableHead className="min-w-[120px]">Request #</TableHead>
                    <TableHead className="min-w-[130px]">Seller</TableHead>
                    <TableHead className="min-w-[100px]">Status</TableHead>
                    <TableHead className="min-w-[70px]">Orders</TableHead>
                    <TableHead className="min-w-[120px]">Amount</TableHead>
                    <TableHead className="min-w-[100px]">Requested</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawals.map((withdrawal) => {
                    const config =
                      statusConfig[withdrawal.status] || statusConfig.PENDING
                    const StatusIcon = config.icon
                    const isExpanded = expandedRows.has(withdrawal.id)
                    const isLoadingDetails = loadingExpand.has(withdrawal.id)
                    const benefits = expandedData[withdrawal.id]
                    const isSelected = selectedRows.has(withdrawal.id)

                    return (
                      <React.Fragment key={withdrawal.id}>
                        <TableRow
                          className={`cursor-pointer hover:bg-muted/50 ${isSelected ? "bg-muted/50" : ""}`}
                        >
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() =>
                                toggleSelectRow(withdrawal.id)
                              }
                              aria-label={`Select ${withdrawal.withdrawalNumber}`}
                            />
                          </TableCell>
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
                            <div>
                              <p className="font-medium">
                                {getSellerName(withdrawal.seller)}
                              </p>
                              {withdrawal.seller.phone && (
                                <p className="text-xs text-muted-foreground">
                                  {withdrawal.seller.phone}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell onClick={() => toggleRow(withdrawal.id)}>
                            <Badge variant={config.variant} className="gap-1">
                              <StatusIcon className="h-3 w-3" />
                              {config.label}
                            </Badge>
                          </TableCell>
                          <TableCell onClick={() => toggleRow(withdrawal.id)}>
                            {withdrawal.orderCount}
                          </TableCell>
                          <TableCell onClick={() => toggleRow(withdrawal.id)}>
                            <div>
                              <p className="font-medium">
                                {formatPrice(withdrawal.requestedAmount)}
                              </p>
                              {withdrawal.approvedAmount !== null &&
                                withdrawal.approvedAmount !==
                                  withdrawal.requestedAmount && (
                                  <p className="text-xs text-green-600">
                                    Approved:{" "}
                                    {formatPrice(withdrawal.approvedAmount)}
                                  </p>
                                )}
                            </div>
                          </TableCell>
                          <TableCell onClick={() => toggleRow(withdrawal.id)}>
                            {new Date(
                              withdrawal.requestedAt
                            ).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <RowActionMenu
                              withdrawal={withdrawal}
                              onAction={handleRowAction}
                              isActionPending={isRowActionPending}
                              locale={locale}
                            />
                          </TableCell>
                        </TableRow>

                        {/* Expanded row with order details */}
                        {isExpanded && (
                          <TableRow>
                            <TableCell
                              colSpan={totalColumns}
                              className="bg-muted/30 p-4"
                            >
                              {isLoadingDetails ? (
                                <div className="flex items-center justify-center py-4">
                                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                              ) : benefits && benefits.length > 0 ? (
                                <div className="space-y-2">
                                  <h4 className="text-sm font-medium">
                                    Included Orders (
                                    {benefits.filter((b) => !b.isVoided).length}
                                    )
                                  </h4>
                                  <div className="overflow-x-auto rounded-md border bg-background">
                                    <Table className="min-w-[950px]">
                                      <TableHeader>
                                        <TableRow>
                                          <TableHead className="min-w-[120px]">
                                            Order
                                          </TableHead>
                                          <TableHead className="min-w-[130px]">
                                            Customer
                                          </TableHead>
                                          <TableHead className="min-w-[180px]">
                                            Items
                                          </TableHead>
                                          <TableHead className="min-w-[120px]">
                                            Warehouse
                                          </TableHead>
                                          <TableHead className="min-w-[100px]">
                                            Revenue
                                          </TableHead>
                                          <TableHead className="min-w-[100px]">
                                            Cost
                                          </TableHead>
                                          <TableHead className="min-w-[100px]">
                                            Delivery
                                          </TableHead>
                                          <TableHead className="min-w-[100px] text-right">
                                            Benefit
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
                                                        `/dashboards/admin/orders/${benefit.order.id}`,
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
                                                    {benefit.order.customer
                                                      ?.name || "N/A"}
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
                                                          ({
                                                            item.quantity
                                                          } /{" "}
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
                                                <div>
                                                  <p className="text-sm">
                                                    {benefit.order
                                                      .fulfillmentWarehouse
                                                      ?.name || "N/A"}
                                                  </p>
                                                  <p className="text-xs text-muted-foreground">
                                                    {benefit.order
                                                      .fulfillmentWarehouse
                                                      ?.city || ""}
                                                  </p>
                                                </div>
                                              </TableCell>
                                              <TableCell>
                                                {formatPrice(
                                                  benefit.totalRevenue
                                                )}
                                              </TableCell>
                                              <TableCell>
                                                {formatPrice(
                                                  benefit.totalCostPrice
                                                )}
                                              </TableCell>
                                              <TableCell>
                                                {formatPrice(
                                                  benefit.deliveryFee
                                                )}
                                              </TableCell>
                                              <TableCell
                                                className={`text-right font-semibold ${
                                                  benefit.benefitAmount < 0
                                                    ? "text-red-600"
                                                    : "text-green-600"
                                                }`}
                                              >
                                                {formatPrice(
                                                  benefit.benefitAmount
                                                )}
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
                                                  Voided
                                                </Badge>
                                              </TableCell>
                                              <TableCell>
                                                {benefit.order.customer?.name ||
                                                  "N/A"}
                                              </TableCell>
                                              <TableCell>-</TableCell>
                                              <TableCell>
                                                {benefit.order
                                                  .fulfillmentWarehouse?.name ||
                                                  "N/A"}
                                              </TableCell>
                                              <TableCell>-</TableCell>
                                              <TableCell>-</TableCell>
                                              <TableCell>-</TableCell>
                                              <TableCell className="text-right text-red-500 line-through">
                                                {formatPrice(
                                                  benefit.benefitAmount
                                                )}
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
                                              <TableCell colSpan={4}>
                                                Total ({nonVoided.length}{" "}
                                                orders)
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
                                <p className="py-4 text-center text-sm text-muted-foreground">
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
          </>
        )}
      </CardContent>

      {/* Floating action bar */}
      <AnimatePresence>
        {selectedRows.size > 0 && (
          <motion.div
            role="toolbar"
            aria-orientation="horizontal"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="fixed inset-x-2 bottom-4 z-50 mx-auto flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-2 overflow-x-auto rounded-md border bg-background p-2 text-foreground shadow-sm"
          >
            {/* Selection count */}
            <div className="flex h-7 items-center rounded-md border pr-1 pl-2.5">
              <span className="whitespace-nowrap text-xs">
                {selectedRows.size} selected
              </span>
              <Separator
                orientation="vertical"
                className="mr-1 ml-2 data-[orientation=vertical]:h-4"
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-5"
                    onClick={clearSelection}
                  >
                    <X className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  sideOffset={10}
                  className="flex items-center gap-2 border bg-accent px-2 py-1 font-semibold text-foreground dark:bg-zinc-900 [&>span]:hidden"
                >
                  <p>Clear selection</p>
                  <kbd className="select-none rounded border bg-background px-1.5 py-px font-mono text-[0.7rem] font-normal text-foreground shadow-xs">
                    <abbr title="Escape" className="no-underline">
                      Esc
                    </abbr>
                  </kbd>
                </TooltipContent>
              </Tooltip>
            </div>

            <Separator
              orientation="vertical"
              className="data-[orientation=vertical]:h-7"
            />

            {/* Action buttons */}
            <div className="flex items-center gap-1.5">
              {canBulkApprove && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-7 gap-1.5 border border-secondary bg-secondary/50 hover:bg-secondary/70 [&>svg]:size-3.5"
                      disabled={isBulkPending}
                      onClick={() => handleBulkAction("approve")}
                    >
                      {getIsBulkActionPending("approve") ? (
                        <Loader className="animate-spin" />
                      ) : (
                        <CheckCircle2 />
                      )}
                      Approve
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent
                    sideOffset={6}
                    className="border bg-accent font-semibold text-foreground dark:bg-zinc-900 [&>span]:hidden"
                  >
                    <p>Approve selected withdrawals</p>
                  </TooltipContent>
                </Tooltip>
              )}

              {canBulkReject && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-7 gap-1.5 border border-secondary bg-secondary/50 hover:bg-secondary/70 [&>svg]:size-3.5"
                      disabled={isBulkPending}
                      onClick={() => handleBulkAction("reject")}
                    >
                      {getIsBulkActionPending("reject") ? (
                        <Loader className="animate-spin" />
                      ) : (
                        <XCircle />
                      )}
                      Reject
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent
                    sideOffset={6}
                    className="border bg-accent font-semibold text-foreground dark:bg-zinc-900 [&>span]:hidden"
                  >
                    <p>Reject selected withdrawals</p>
                  </TooltipContent>
                </Tooltip>
              )}

              {canBulkMarkPaid && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-7 gap-1.5 border border-secondary bg-secondary/50 hover:bg-secondary/70 [&>svg]:size-3.5"
                      disabled={isBulkPending}
                      onClick={() => handleBulkAction("mark_paid")}
                    >
                      {getIsBulkActionPending("mark_paid") ? (
                        <Loader className="animate-spin" />
                      ) : (
                        <Banknote />
                      )}
                      Mark Paid
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent
                    sideOffset={6}
                    className="border bg-accent font-semibold text-foreground dark:bg-zinc-900 [&>span]:hidden"
                  >
                    <p>Mark selected as paid</p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}

// ── Row-level dropdown action menu ──────────────────────────────────────

interface RowActionMenuProps {
  withdrawal: Withdrawal
  onAction: (withdrawalId: string, action: string) => void
  isActionPending: boolean
  locale: LocaleType
}

function RowActionMenu({
  withdrawal,
  onAction,
  isActionPending,
}: RowActionMenuProps) {
  const canStartReview = withdrawal.status === "PENDING"
  const canApprove = ["PENDING", "REVIEWING"].includes(withdrawal.status)
  const canReject = ["PENDING", "REVIEWING"].includes(withdrawal.status)
  const canMarkPaid = withdrawal.status === "APPROVED"
  const hasQuickActions =
    canStartReview || canApprove || canReject || canMarkPaid

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Open menu"
          variant="ghost"
          className="flex size-8 p-0 data-[state=open]:bg-muted"
        >
          <Ellipsis className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onAction(withdrawal.id, "view")}>
          <Eye className="mr-2 h-4 w-4" />
          View Details
        </DropdownMenuItem>

        {hasQuickActions && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Quick Actions</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {canStartReview && (
                  <DropdownMenuItem
                    onClick={() => onAction(withdrawal.id, "start_review")}
                    disabled={isActionPending}
                  >
                    <Search className="mr-2 h-4 w-4" />
                    Start Review
                  </DropdownMenuItem>
                )}
                {canApprove && (
                  <DropdownMenuItem
                    onClick={() => onAction(withdrawal.id, "approve")}
                    disabled={isActionPending}
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Approve
                  </DropdownMenuItem>
                )}
                {canReject && (
                  <DropdownMenuItem
                    onClick={() => onAction(withdrawal.id, "reject")}
                    disabled={isActionPending}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Reject
                  </DropdownMenuItem>
                )}
                {canMarkPaid && (
                  <DropdownMenuItem
                    onClick={() => onAction(withdrawal.id, "mark_paid")}
                    disabled={isActionPending}
                  >
                    <Banknote className="mr-2 h-4 w-4" />
                    Mark as Paid
                  </DropdownMenuItem>
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
