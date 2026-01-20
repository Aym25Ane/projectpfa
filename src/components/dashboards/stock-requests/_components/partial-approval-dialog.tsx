"use client"

import React from "react"
import { partialApproveStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Info,
  Loader2,
  Package,
} from "lucide-react"

import type { StockRequestTableData } from "../_lib/types"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

// Type for item approval state
type ItemApproval = {
  itemId: number
  requestedQuantity: number
  approvedQuantity: number
  availableQuantity?: number
  productName?: string
  variantName?: string
  variantSku?: string
}

const partialApprovalSchema = z.object({
  notes: z.string().optional(),
  confirmation: z.boolean().refine((val) => val === true, {
    message: "You must confirm to approve this request",
  }),
})

type PartialApprovalFormData = z.infer<typeof partialApprovalSchema>

interface PartialApprovalDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest: StockRequestTableData | null
  showTrigger?: boolean
  onSuccess?: () => void
}

export function PartialApprovalDialog({
  open,
  onOpenChange,
  stockRequest,
  showTrigger = true,
  onSuccess,
}: PartialApprovalDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  // Local state for item approvals
  const [itemApprovals, setItemApprovals] = React.useState<ItemApproval[]>([])

  // Initialize item approvals when stockRequest changes
  React.useEffect(() => {
    if (stockRequest?.items) {
      setItemApprovals(
        stockRequest.items.map((item) => {
          const pva = item.productVariantAssignment
          const variant = pva?.productVariant
          const product = pva?.product

          return {
            itemId: item.id,
            requestedQuantity: item.requestedQuantity,
            approvedQuantity: item.approvedQuantity || item.requestedQuantity, // Default to full approval
            availableQuantity: 100, // This would come from actual stock data
            productName: product?.name,
            variantName: variant?.name,
            variantSku: variant?.sku,
          }
        })
      )
    }
  }, [stockRequest])

  const form = useForm<PartialApprovalFormData>({
    resolver: zodResolver(partialApprovalSchema),
    defaultValues: {
      notes: "",
      confirmation: false,
    },
  })

  // Calculate totals and approval status
  const totals = React.useMemo(() => {
    const totalRequested = itemApprovals.reduce(
      (sum, item) => sum + item.requestedQuantity,
      0
    )
    const totalApproved = itemApprovals.reduce(
      (sum, item) => sum + item.approvedQuantity,
      0
    )
    const approvalPercentage =
      totalRequested > 0 ? (totalApproved / totalRequested) * 100 : 0

    const isFullyApproved = totalApproved === totalRequested
    const isPartiallyApproved =
      totalApproved > 0 && totalApproved < totalRequested
    const isRejected = totalApproved === 0

    return {
      totalRequested,
      totalApproved,
      approvalPercentage,
      isFullyApproved,
      isPartiallyApproved,
      isRejected,
    }
  }, [itemApprovals])

  // Quick action handlers
  const handleApproveAll = () => {
    setItemApprovals((items) =>
      items.map((item) => ({
        ...item,
        approvedQuantity: item.requestedQuantity,
      }))
    )
  }

  const handleRejectAll = () => {
    setItemApprovals((items) =>
      items.map((item) => ({ ...item, approvedQuantity: 0 }))
    )
  }

  const handleApproveAvailable = () => {
    setItemApprovals((items) =>
      items.map((item) => ({
        ...item,
        approvedQuantity: Math.min(
          item.requestedQuantity,
          item.availableQuantity || item.requestedQuantity
        ),
      }))
    )
  }

  const updateItemApproval = (index: number, approvedQuantity: number) => {
    setItemApprovals((items) =>
      items.map((item, i) =>
        i === index ? { ...item, approvedQuantity } : item
      )
    )
  }

  function onSubmit() {
    if (!stockRequest) return

    // Validate that at least one item has approved quantity > 0
    if (itemApprovals.every((item) => item.approvedQuantity === 0)) {
      toast.error(
        "At least one item must have an approved quantity greater than 0"
      )
      return
    }

    startTransition(async () => {
      try {
        const itemApprovalsData = itemApprovals.map((item) => ({
          itemId: item.itemId,
          approvedQuantity: item.approvedQuantity,
        }))

        const result = await partialApproveStockRequest(
          stockRequest.id,
          itemApprovalsData
        )

        if (result.success) {
          toast.success(result.message)
          onOpenChange(false)
          onSuccess?.()
          form.reset()
        } else {
          toast.error(result.message)
        }
      } catch (_error) {
        toast.error("Something went wrong. Please try again.")
      }
    })
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      form.reset()
    }
    onOpenChange(open)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showTrigger && (
        <Button variant="outline" size="sm">
          <Calculator className="mr-2 h-4 w-4" />
          Partial Approval
        </Button>
      )}
      <DialogContent className="w-full sm:max-w-4xl lg:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Partial Approval - Request #{stockRequest?.requestNumber}
          </DialogTitle>
          <DialogDescription>
            Review and set approved quantities for each item. You can approve
            different quantities than requested based on availability and
            business needs.
          </DialogDescription>
        </DialogHeader>

        {stockRequest && (
          <div className="space-y-6">
            {/* Request Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  <strong>From:</strong>{" "}
                  {stockRequest.requestingWarehouse?.name}
                  <br />
                  <strong>Priority:</strong> {stockRequest.priority}
                </AlertDescription>
              </Alert>

              <Alert>
                <Package className="h-4 w-4" />
                <AlertDescription>
                  <strong>Items:</strong> {stockRequest.items.length}
                  <br />
                  <strong>Total Requested:</strong> {totals.totalRequested}
                </AlertDescription>
              </Alert>

              <Alert
                className={`${
                  totals.isFullyApproved
                    ? "border-green-200 bg-green-50"
                    : totals.isPartiallyApproved
                      ? "border-yellow-200 bg-yellow-50"
                      : totals.isRejected
                        ? "border-red-200 bg-red-50"
                        : ""
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>
                  <strong>Status:</strong>{" "}
                  {totals.isFullyApproved
                    ? "Fully Approved"
                    : totals.isPartiallyApproved
                      ? "Partially Approved"
                      : totals.isRejected
                        ? "Rejected"
                        : "Under Review"}
                  <br />
                  <strong>Total Approved:</strong> {totals.totalApproved}
                </AlertDescription>
              </Alert>
            </div>

            {/* Approval Progress */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label className="text-sm font-medium">Approval Progress</Label>
                <Badge
                  variant={
                    totals.isFullyApproved
                      ? "default"
                      : totals.isPartiallyApproved
                        ? "secondary"
                        : "outline"
                  }
                >
                  {totals.approvalPercentage.toFixed(1)}% Approved
                </Badge>
              </div>
              <Progress value={totals.approvalPercentage} className="h-2" />
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleApproveAll}
                className="text-green-600 border-green-200 hover:bg-green-50"
              >
                <CheckCircle2 className="mr-1 h-4 w-4" />
                Approve All
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleApproveAvailable}
                className="text-blue-600 border-blue-200 hover:bg-blue-50"
              >
                <Package className="mr-1 h-4 w-4" />
                Approve Available
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRejectAll}
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                <AlertTriangle className="mr-1 h-4 w-4" />
                Reject All
              </Button>
            </div>

            <Separator />

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Items Table */}
              <div className="space-y-4">
                <Label className="text-base font-semibold">
                  Item Approvals
                </Label>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="min-w-[200px]">Product</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead>Available</TableHead>
                        <TableHead className="w-[150px]">
                          Approved Qty
                        </TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itemApprovals.map((item, index) => {
                        const isOverAvailable =
                          item.approvedQuantity >
                          (item.availableQuantity || Infinity)
                        const isFullyApproved =
                          item.approvedQuantity === item.requestedQuantity
                        const isPartiallyApproved =
                          item.approvedQuantity > 0 &&
                          item.approvedQuantity < item.requestedQuantity
                        const isRejected = item.approvedQuantity === 0

                        return (
                          <TableRow key={item.itemId}>
                            <TableCell>
                              <div className="space-y-1">
                                <p className="font-medium truncate max-w-[250px]">
                                  {item.productName || `Item #${item.itemId}`}
                                </p>
                                {item.variantName && (
                                  <p className="text-xs text-muted-foreground truncate max-w-[250px]">
                                    {item.variantName} • SKU: {item.variantSku}
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{item.requestedQuantity}</TableCell>
                            <TableCell>
                              <Badge variant="outline">
                                {item.availableQuantity || "∞"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <Input
                                  type="number"
                                  min="0"
                                  max={item.requestedQuantity}
                                  value={item.approvedQuantity}
                                  onChange={(e) =>
                                    updateItemApproval(
                                      index,
                                      parseInt(e.target.value) || 0
                                    )
                                  }
                                  className={`w-full ${isOverAvailable ? "border-red-300 focus:border-red-500" : ""}`}
                                />
                                {isOverAvailable && (
                                  <p className="text-xs text-red-600">
                                    Exceeds available quantity
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  isFullyApproved
                                    ? "default"
                                    : isPartiallyApproved
                                      ? "secondary"
                                      : isRejected
                                        ? "destructive"
                                        : "outline"
                                }
                              >
                                {isFullyApproved
                                  ? "Approved"
                                  : isPartiallyApproved
                                    ? "Partial"
                                    : isRejected
                                      ? "Rejected"
                                      : "Pending"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Validation Warnings */}
              {totals.isRejected && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    You have rejected all items. This will set the request
                    status to REJECTED.
                  </AlertDescription>
                </Alert>
              )}

              {itemApprovals.some(
                (item) =>
                  item.approvedQuantity > (item.availableQuantity || Infinity)
              ) && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Some approved quantities exceed available stock. Please
                    adjust before proceeding.
                  </AlertDescription>
                </Alert>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <Label htmlFor="notes">Approval Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about this approval decision..."
                  {...form.register("notes")}
                  rows={3}
                />
              </div>

              {/* Confirmation */}
              <div className="flex items-center space-x-2 p-4 bg-muted/30 rounded-lg">
                <input
                  type="checkbox"
                  id="confirmation"
                  {...form.register("confirmation")}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <label htmlFor="confirmation" className="text-sm font-medium">
                  I confirm the approval quantities are correct and want to
                  proceed with this decision
                </label>
              </div>
              {form.formState.errors.confirmation && (
                <p className="text-sm text-red-600 mt-1">
                  {form.formState.errors.confirmation.message}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isPending ||
                    !form.watch("confirmation") ||
                    itemApprovals.some(
                      (item) =>
                        item.approvedQuantity >
                        (item.availableQuantity || Infinity)
                    )
                  }
                  className={`${
                    totals.isFullyApproved
                      ? "bg-green-600 hover:bg-green-700"
                      : totals.isPartiallyApproved
                        ? "bg-yellow-600 hover:bg-yellow-700"
                        : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {totals.isFullyApproved
                    ? "Approve All Items"
                    : totals.isPartiallyApproved
                      ? "Partially Approve"
                      : "Reject Request"}
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
