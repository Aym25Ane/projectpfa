"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Pencil,
  Search,
  User,
  X,
  XCircle,
} from "lucide-react"

import type { LocaleType } from "@/types"

import { formatPrice } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Shell } from "@/components/shell"
import {
  getAdminWithdrawalDetails,
  processWithdrawalPayment,
  reviewWithdrawal,
  updateWithdrawalBenefitDeliveryFee,
} from "../_lib/actions"

interface Benefit {
  id: string
  orderId: number
  benefitAmount: number
  totalRevenue: number
  totalCostPrice: number
  deliveryFee: number
  completedAt: Date | null
  isVoided: boolean
  voidReason: string | null
  order: {
    id: number
    orderNumber: string
    createdAt: Date
    totalPrice: number
    deliveryFeeAmount: number
    status: string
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
  reviewedAt: Date | null
  approvedAt: Date | null
  paidAt: Date | null
  sellerNotes: string | null
  adminNotes: string | null
  rejectionReason: string | null
  paymentMethod: string | null
  paymentRef: string | null
  seller: {
    id: string
    firstName: string | null
    lastName: string | null
    storeName: string | null
    phone: string | null
    email: string | null
    bankName: string | null
    bankAccountNumber: string | null
    bankAccountHolderName: string | null
    iban: string | null
  }
  reviewer: { firstName: string | null; lastName: string | null } | null
  approver: { firstName: string | null; lastName: string | null } | null
  payer: { firstName: string | null; lastName: string | null } | null
  benefits: Benefit[]
  liabilityCharges: Array<{
    id: string
    amount: number
    reason: string
    status: string
    createdAt: Date
    order: {
      id: number
      orderNumber: string
    }
  }>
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

interface AdminWithdrawalReviewProps {
  withdrawalId: string
}

export function AdminWithdrawalReview({
  withdrawalId,
}: AdminWithdrawalReviewProps) {
  const params = useParams()
  const locale = params.lang as LocaleType
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [withdrawal, setWithdrawal] = useState<Withdrawal | null>(null)
  const [selectedBenefits, setSelectedBenefits] = useState<Set<string>>(
    new Set()
  )
  const [adminNotes, setAdminNotes] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [editingDeliveryFeeFor, setEditingDeliveryFeeFor] = useState<
    string | null
  >(null)
  const [deliveryFeeDrafts, setDeliveryFeeDrafts] = useState<
    Record<string, string>
  >({})
  const [updatingDeliveryFeeBenefitId, setUpdatingDeliveryFeeBenefitId] =
    useState<string | null>(null)

  // Payment dialog
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState("")
  const [paymentRef, setPaymentRef] = useState("")

  // Rejection dialog
  const [showRejectDialog, setShowRejectDialog] = useState(false)

  useEffect(() => {
    async function fetchWithdrawal() {
      setIsLoading(true)
      try {
        const result = await getAdminWithdrawalDetails(withdrawalId)
        if (result.success && result.data) {
          const data = result.data as unknown as Withdrawal
          setWithdrawal(data)
          // Select all non-voided benefits by default
          setSelectedBenefits(
            new Set(
              (data.benefits as Benefit[])
                .filter((b: Benefit) => !b.isVoided)
                .map((b: Benefit) => b.id)
            )
          )
        }
      } catch (_error) {
        console.error("Failed to fetch withdrawal:", _error)
        toast.error("Failed to load withdrawal details")
      } finally {
        setIsLoading(false)
      }
    }

    fetchWithdrawal()
  }, [withdrawalId])

  const handleSelectAll = () => {
    if (!withdrawal) return
    const nonVoidedBenefits = withdrawal.benefits.filter((b) => !b.isVoided)
    if (selectedBenefits.size === nonVoidedBenefits.length) {
      setSelectedBenefits(new Set())
    } else {
      setSelectedBenefits(new Set(nonVoidedBenefits.map((b) => b.id)))
    }
  }

  const handleSelectBenefit = (id: string) => {
    const newSelected = new Set(selectedBenefits)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedBenefits(newSelected)
  }

  const selectedAmount =
    withdrawal?.benefits
      .filter((b) => selectedBenefits.has(b.id))
      .reduce((sum, b) => sum + b.benefitAmount, 0) ?? 0

  const handleStartReview = async () => {
    setIsSubmitting(true)
    try {
      const result = await reviewWithdrawal({
        withdrawalId,
        action: "start_review",
      })

      if (result.success) {
        toast.success("Started reviewing withdrawal")
        router.refresh()
        // Refetch
        const newResult = await getAdminWithdrawalDetails(withdrawalId)
        if (newResult.success && newResult.data) {
          setWithdrawal(newResult.data as unknown as Withdrawal)
        }
      } else {
        toast.error(result.error || "Failed to start review")
      }
    } catch (_error) {
      toast.error("Failed to start review")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleApprove = async () => {
    if (selectedBenefits.size === 0) {
      toast.error("Please select at least one order to approve")
      return
    }

    setIsSubmitting(true)
    try {
      const result = await reviewWithdrawal({
        withdrawalId,
        action: "approve",
        approvedBenefitIds: Array.from(selectedBenefits),
        adminNotes: adminNotes || undefined,
      })

      if (result.success) {
        toast.success("Withdrawal approved successfully")
        router.refresh()
        // Refetch
        const newResult = await getAdminWithdrawalDetails(withdrawalId)
        if (newResult.success && newResult.data) {
          setWithdrawal(newResult.data as unknown as Withdrawal)
        }
      } else {
        toast.error(result.error || "Failed to approve withdrawal")
      }
    } catch (_error) {
      toast.error("Failed to approve withdrawal")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error("Please provide a rejection reason")
      return
    }

    setIsSubmitting(true)
    try {
      const result = await reviewWithdrawal({
        withdrawalId,
        action: "reject",
        rejectionReason: rejectionReason.trim(),
        adminNotes: adminNotes || undefined,
      })

      if (result.success) {
        toast.success("Withdrawal rejected")
        setShowRejectDialog(false)
        router.push(
          ensureLocalizedPathname("/dashboards/admin/withdrawals", locale)
        )
      } else {
        toast.error(result.error || "Failed to reject withdrawal")
      }
    } catch (_error) {
      toast.error("Failed to reject withdrawal")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMarkPaid = async () => {
    if (!paymentMethod) {
      toast.error("Please select a payment method")
      return
    }

    setIsSubmitting(true)
    try {
      const result = await processWithdrawalPayment({
        withdrawalId,
        paymentMethod,
        paymentRef: paymentRef || undefined,
        adminNotes: adminNotes || undefined,
      })

      if (result.success) {
        toast.success("Withdrawal marked as paid")
        setShowPaymentDialog(false)
        router.push(
          ensureLocalizedPathname("/dashboards/admin/withdrawals", locale)
        )
      } else {
        toast.error(result.error || "Failed to process payment")
      }
    } catch (_error) {
      toast.error("Failed to process payment")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleStartEditDeliveryFee = (benefit: Benefit) => {
    setEditingDeliveryFeeFor(benefit.id)
    setDeliveryFeeDrafts((prev) => ({
      ...prev,
      [benefit.id]: String(benefit.deliveryFee),
    }))
  }

  const handleCancelEditDeliveryFee = () => {
    setEditingDeliveryFeeFor(null)
  }

  const handleSaveDeliveryFee = async (benefit: Benefit) => {
    const rawValue = deliveryFeeDrafts[benefit.id]
    const parsedDeliveryFee = Number(rawValue)

    if (!rawValue || Number.isNaN(parsedDeliveryFee) || parsedDeliveryFee < 0) {
      toast.error("Please enter a valid delivery fee")
      return
    }

    setUpdatingDeliveryFeeBenefitId(benefit.id)
    try {
      const result = await updateWithdrawalBenefitDeliveryFee({
        withdrawalId,
        benefitId: benefit.id,
        deliveryFee: parsedDeliveryFee,
      })

      if (!result.success || !result.data) {
        toast.error(result.error || "Failed to update delivery fee")
        return
      }

      const updatedData = result.data

      setWithdrawal((prev) => {
        if (!prev) return prev

        let requestedAmountDelta = 0
        const updatedBenefits = prev.benefits.map((b) => {
          if (b.id !== benefit.id) return b

          requestedAmountDelta = updatedData.benefitAmount - b.benefitAmount
          return {
            ...b,
            deliveryFee: updatedData.deliveryFee,
            benefitAmount: updatedData.benefitAmount,
          }
        })

        return {
          ...prev,
          requestedAmount: prev.requestedAmount + requestedAmountDelta,
          approvedAmount:
            prev.status === "APPROVED" && prev.approvedAmount !== null
              ? prev.approvedAmount + requestedAmountDelta
              : prev.approvedAmount,
          benefits: updatedBenefits,
        }
      })

      toast.success("Delivery fee updated")
      setEditingDeliveryFeeFor(null)
      router.refresh()
    } catch (_error) {
      toast.error("Failed to update delivery fee")
    } finally {
      setUpdatingDeliveryFeeBenefitId(null)
    }
  }

  if (isLoading) {
    return (
      <Shell>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Shell>
    )
  }

  if (!withdrawal) {
    return (
      <Shell>
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            Withdrawal not found or you don&apos;t have permission to view it.
          </AlertDescription>
        </Alert>
      </Shell>
    )
  }

  const config = statusConfig[withdrawal.status] || statusConfig.PENDING
  const StatusIcon = config.icon
  const canReview = ["PENDING", "REVIEWING"].includes(withdrawal.status)
  const canEditDeliveryFees = ["REVIEWING", "APPROVED"].includes(
    withdrawal.status
  )
  const canPay = withdrawal.status === "APPROVED"
  const nonVoidedBenefits = withdrawal.benefits.filter((b) => !b.isVoided)
  const voidedBenefits = withdrawal.benefits.filter((b) => b.isVoided)
  const liabilityCharges = withdrawal.liabilityCharges ?? []
  const totalLiabilityDeduction = liabilityCharges.reduce(
    (sum, charge) => sum + charge.amount,
    0
  )

  return (
    <Shell className="w-full min-w-0 gap-3 overflow-x-hidden !items-stretch sm:gap-6">
      {/* Header */}
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant="ghost" size="icon" asChild>
          <Link
            href={ensureLocalizedPathname(
              "/dashboards/admin/withdrawals",
              locale
            )}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h1 className="max-w-full break-words text-lg font-bold tracking-tight sm:text-2xl">
              {withdrawal.withdrawalNumber}
            </h1>
            <Badge variant={config.variant} className="gap-1">
              <StatusIcon className="h-3 w-3" />
              {config.label}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            Requested on {new Date(withdrawal.requestedAt).toLocaleDateString()}
          </p>
        </div>

        {/* Action buttons */}
        {canReview && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            {withdrawal.status === "PENDING" && (
              <Button
                variant="outline"
                onClick={handleStartReview}
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Search className="mr-2 h-4 w-4" />
                )}
                Start Review
              </Button>
            )}
            <Button
              variant="destructive"
              onClick={() => setShowRejectDialog(true)}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              <XCircle className="mr-2 h-4 w-4" />
              Reject
            </Button>
            <Button
              onClick={handleApprove}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Approve Selected ({selectedBenefits.size})
            </Button>
          </div>
        )}

        {canPay && (
          <Button
            onClick={() => setShowPaymentDialog(true)}
            className="w-full sm:w-auto"
          >
            <Banknote className="mr-2 h-4 w-4" />
            Mark as Paid
          </Button>
        )}
      </div>

      <div className="grid w-full min-w-0 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Seller info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Seller Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="font-medium">
                {withdrawal.seller.storeName ||
                  `${withdrawal.seller.firstName || ""} ${withdrawal.seller.lastName || ""}`.trim() ||
                  "N/A"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Phone</p>
              <p className="font-medium">{withdrawal.seller.phone || "N/A"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium">{withdrawal.seller.email || "N/A"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Bank info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              Bank Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Bank</p>
              <p className="font-medium break-words">
                {withdrawal.seller.bankName || "Not provided"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Account Holder</p>
              <p className="font-medium break-words">
                {withdrawal.seller.bankAccountHolderName || "Not provided"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Account Number</p>
              <p className="font-medium break-all">
                {withdrawal.seller.bankAccountNumber || "Not provided"}
              </p>
            </div>
            {withdrawal.seller.iban && (
              <div>
                <p className="text-sm text-muted-foreground">IBAN</p>
                <p className="font-medium break-all">
                  {withdrawal.seller.iban}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Amount summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Banknote className="h-4 w-4" />
              Amount Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Requested</p>
              <p className="truncate text-lg font-bold sm:text-2xl">
                {formatPrice(withdrawal.requestedAmount)}
              </p>
            </div>
            {canReview && selectedBenefits.size > 0 && (
              <div className="border-t pt-3">
                <p className="text-sm text-muted-foreground">
                  Selected for Approval
                </p>
                <p className="truncate text-lg font-semibold text-green-600 sm:text-xl">
                  {formatPrice(selectedAmount)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedBenefits.size} of {nonVoidedBenefits.length} orders
                </p>
              </div>
            )}
            {withdrawal.approvedAmount !== null && (
              <div className="border-t pt-3">
                <p className="text-sm text-muted-foreground">Approved</p>
                <p className="truncate text-lg font-semibold text-green-600 sm:text-xl">
                  {formatPrice(withdrawal.approvedAmount)}
                </p>
              </div>
            )}
            {totalLiabilityDeduction > 0 ? (
              <div className="border-t pt-3">
                <p className="text-sm text-muted-foreground">
                  Liability Deductions
                </p>
                <p className="truncate text-lg font-semibold text-red-600 sm:text-xl">
                  -{formatPrice(totalLiabilityDeduction)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {liabilityCharges.length} charge(s) attached to this
                  withdrawal
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {liabilityCharges.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{"Liability Charges"}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>{"Order"}</TableHead>
                    <TableHead>{"Reason"}</TableHead>
                    <TableHead>{"Status"}</TableHead>
                    <TableHead>{"Created"}</TableHead>
                    <TableHead className="text-right">{"Amount"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {liabilityCharges.map((charge) => (
                    <TableRow key={charge.id}>
                      <TableCell>
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-0"
                          onClick={() =>
                            router.push(
                              ensureLocalizedPathname(
                                `/dashboards/admin/orders/${charge.order.id}`,
                                locale
                              )
                            )
                          }
                        >
                          {charge.order.orderNumber}
                        </Button>
                      </TableCell>
                      <TableCell
                        className="max-w-[320px] truncate"
                        title={charge.reason}
                      >
                        {charge.reason}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            charge.status === "APPLIED"
                              ? "default"
                              : charge.status === "WAIVED"
                                ? "outline"
                                : "secondary"
                          }
                        >
                          {charge.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(charge.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-red-600">
                        -{formatPrice(charge.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/50">
                    <TableCell colSpan={4} className="font-semibold">
                      {"Total Liability Deduction"}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-red-600">
                      -{formatPrice(totalLiabilityDeduction)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Seller notes */}
      {withdrawal.sellerNotes && (
        <Alert>
          <User className="h-4 w-4" />
          <AlertTitle>Seller Notes</AlertTitle>
          <AlertDescription>{withdrawal.sellerNotes}</AlertDescription>
        </Alert>
      )}

      {/* Voided orders warning */}
      {voidedBenefits.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Voided Orders</AlertTitle>
          <AlertDescription>
            {voidedBenefits.length} order(s) have been voided
            (returned/cancelled) and cannot be included in this withdrawal.
          </AlertDescription>
        </Alert>
      )}

      {/* Orders table */}
      <Card className="w-full min-w-0 border-0 bg-transparent shadow-none">
        <CardHeader className="flex flex-row items-center justify-between px-0 pt-0">
          <CardTitle>Orders ({nonVoidedBenefits.length})</CardTitle>
          {canReview && (
            <Button variant="outline" size="sm" onClick={handleSelectAll}>
              {selectedBenefits.size === nonVoidedBenefits.length
                ? "Deselect All"
                : "Select All"}
            </Button>
          )}
        </CardHeader>
        <CardContent className="min-w-0 px-0 pb-0">
          <div className="overflow-x-auto rounded-md border">
            <Table className="min-w-[1000px]">
              <TableHeader>
                <TableRow>
                  {canReview && (
                    <TableHead className="w-12">
                      <Checkbox
                        checked={
                          nonVoidedBenefits.length > 0 &&
                          selectedBenefits.size === nonVoidedBenefits.length
                        }
                        onCheckedChange={handleSelectAll}
                      />
                    </TableHead>
                  )}
                  <TableHead className="min-w-[120px]">Order</TableHead>
                  <TableHead className="min-w-[130px]">Customer</TableHead>
                  <TableHead className="min-w-[180px]">Items</TableHead>
                  <TableHead className="min-w-[120px]">Warehouse</TableHead>
                  <TableHead className="min-w-[100px]">Revenue</TableHead>
                  <TableHead className="min-w-[100px]">Cost</TableHead>
                  <TableHead className="min-w-[100px]">Delivery</TableHead>
                  <TableHead className="min-w-[100px] text-right">
                    Benefit
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nonVoidedBenefits.map((benefit) => (
                  <TableRow
                    key={benefit.id}
                    className={
                      canReview && selectedBenefits.has(benefit.id)
                        ? "bg-muted/50"
                        : ""
                    }
                  >
                    {canReview && (
                      <TableCell>
                        <Checkbox
                          checked={selectedBenefits.has(benefit.id)}
                          onCheckedChange={() =>
                            handleSelectBenefit(benefit.id)
                          }
                        />
                      </TableCell>
                    )}
                    <TableCell>
                      <div>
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
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p>{benefit.order.customer?.name || "N/A"}</p>
                        <p className="text-xs text-muted-foreground">
                          {benefit.order.customer?.phone || ""}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="whitespace-nowrap">
                        {benefit.order.orderItems?.map((item) => (
                          <div key={item.id} className="text-sm">
                            <span className="font-medium">
                              ● {item.productVariantAssignment?.product?.name}
                            </span>
                            <span className="text-muted-foreground">
                              {" "}
                              ({item.quantity} /{" "}
                              {item.productVariantAssignment?.productVariant
                                ?.name ?? "-"}
                              )
                            </span>
                          </div>
                        )) ?? (
                          <span className="text-xs text-muted-foreground">
                            -
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p>
                          {benefit.order.fulfillmentWarehouse?.name || "N/A"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {benefit.order.fulfillmentWarehouse?.city || ""}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>{formatPrice(benefit.totalRevenue)}</TableCell>
                    <TableCell>{formatPrice(benefit.totalCostPrice)}</TableCell>
                    <TableCell>
                      {canEditDeliveryFees ? (
                        editingDeliveryFeeFor === benefit.id ? (
                          <div className="flex min-w-[180px] items-center gap-2">
                            <Input
                              value={deliveryFeeDrafts[benefit.id] ?? ""}
                              onChange={(e) =>
                                setDeliveryFeeDrafts((prev) => ({
                                  ...prev,
                                  [benefit.id]: e.target.value,
                                }))
                              }
                              type="number"
                              min={0}
                              step="0.01"
                              className="h-8"
                              disabled={
                                updatingDeliveryFeeBenefitId === benefit.id
                              }
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => handleSaveDeliveryFee(benefit)}
                              disabled={
                                updatingDeliveryFeeBenefitId === benefit.id
                              }
                            >
                              {updatingDeliveryFeeBenefitId === benefit.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Check className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={handleCancelEditDeliveryFee}
                              disabled={
                                updatingDeliveryFeeBenefitId === benefit.id
                              }
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span>{formatPrice(benefit.deliveryFee)}</span>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() =>
                                handleStartEditDeliveryFee(benefit)
                              }
                              disabled={isSubmitting}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )
                      ) : (
                        formatPrice(benefit.deliveryFee)
                      )}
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
                {voidedBenefits.map((benefit) => (
                  <TableRow key={benefit.id} className="opacity-50">
                    {canReview && <TableCell></TableCell>}
                    <TableCell>
                      <div>
                        <p className="font-medium line-through">
                          {benefit.order.orderNumber}
                        </p>
                        <Badge variant="destructive" className="text-xs">
                          Voided
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      {benefit.order.customer?.name || "N/A"}
                    </TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>
                      {benefit.order.fulfillmentWarehouse?.name || "N/A"}
                    </TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell className="text-right text-red-500 line-through">
                      {formatPrice(benefit.benefitAmount)}
                    </TableCell>
                  </TableRow>
                ))}

                {/* Sum totals row */}
                {(() => {
                  const sumRevenue = nonVoidedBenefits.reduce(
                    (s, b) => s + b.totalRevenue,
                    0
                  )
                  const sumCost = nonVoidedBenefits.reduce(
                    (s, b) => s + b.totalCostPrice,
                    0
                  )
                  const sumDelivery = nonVoidedBenefits.reduce(
                    (s, b) => s + b.deliveryFee,
                    0
                  )
                  const sumBenefit = nonVoidedBenefits.reduce(
                    (s, b) => s + b.benefitAmount,
                    0
                  )
                  const colSpan = canReview ? 5 : 4
                  return (
                    <TableRow className="bg-muted/50 font-semibold">
                      <TableCell colSpan={colSpan}>
                        Total ({nonVoidedBenefits.length} orders)
                      </TableCell>
                      <TableCell>{formatPrice(sumRevenue)}</TableCell>
                      <TableCell>{formatPrice(sumCost)}</TableCell>
                      <TableCell>{formatPrice(sumDelivery)}</TableCell>
                      <TableCell
                        className={`text-right ${
                          sumBenefit < 0 ? "text-red-600" : "text-green-600"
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
        </CardContent>
      </Card>

      {/* Admin notes */}
      {canReview && (
        <Card className="w-full min-w-0">
          <CardHeader>
            <CardTitle>Admin Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Add notes for the seller or internal reference..."
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={3}
            />
          </CardContent>
        </Card>
      )}

      {/* Reject dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent className="max-w-[calc(100vw-1rem)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Reject Withdrawal Request</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting this withdrawal. The seller
              will be notified.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="rejection-reason">Rejection Reason *</Label>
              <Textarea
                id="rejection-reason"
                placeholder="Explain why this withdrawal is being rejected..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowRejectDialog(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={isSubmitting || !rejectionReason.trim()}
            >
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="mr-2 h-4 w-4" />
              )}
              Reject Withdrawal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-[calc(100vw-1rem)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Mark as Paid</DialogTitle>
            <DialogDescription>
              Confirm payment details for this withdrawal of{" "}
              <strong>{formatPrice(withdrawal.approvedAmount ?? 0)}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="payment-method">Payment Method *</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="mobile_money">Mobile Money</SelectItem>
                  <SelectItem value="check">Check</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-ref">Payment Reference</Label>
              <Input
                id="payment-ref"
                placeholder="Transaction ID, check number, etc."
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
              />
            </div>
            <div className="rounded-lg bg-muted p-4">
              <h4 className="mb-2 font-medium">Seller Bank Details</h4>
              <div className="space-y-1 text-sm">
                <p>
                  <span className="text-muted-foreground">Bank:</span>{" "}
                  {withdrawal.seller.bankName || "Not provided"}
                </p>
                <p>
                  <span className="text-muted-foreground">Account:</span>{" "}
                  {withdrawal.seller.bankAccountNumber || "Not provided"}
                </p>
                <p>
                  <span className="text-muted-foreground">Holder:</span>{" "}
                  {withdrawal.seller.bankAccountHolderName || "Not provided"}
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPaymentDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleMarkPaid}
              disabled={isSubmitting || !paymentMethod}
            >
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Banknote className="mr-2 h-4 w-4" />
              )}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  )
}
