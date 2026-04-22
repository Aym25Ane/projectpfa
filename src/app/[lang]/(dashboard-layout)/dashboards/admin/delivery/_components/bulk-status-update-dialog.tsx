"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { bulkUpdateDeliveryStatus } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  DELIVERED_STATUSES,
  IN_PROGRESS_STATUSES,
  NEW_PARCEL_STATUSES,
  RETURN_STATUSES,
  STATUS_DISPLAY,
  WAITING_PICKUP_STATUSES,
} from "../_lib/status-categories"

interface DeliverySelection {
  id: string
  type: "INTERNAL" | "EXTERNAL"
}

interface BulkStatusUpdateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deliveries: DeliverySelection[]
  onSuccess?: () => void
}

// Group statuses by category for better UX
const STATUS_GROUPS = [
  { label: "New", statuses: NEW_PARCEL_STATUSES },
  { label: "Waiting Pickup", statuses: WAITING_PICKUP_STATUSES },
  { label: "In Progress", statuses: IN_PROGRESS_STATUSES },
  { label: "Delivered (Success)", statuses: DELIVERED_STATUSES },
  { label: "Returns (Failed)", statuses: RETURN_STATUSES },
]

export function BulkStatusUpdateDialog({
  open,
  onOpenChange,
  deliveries,
  onSuccess,
}: BulkStatusUpdateDialogProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = React.useState(false)
  const [selectedStatus, setSelectedStatus] =
    React.useState<InternalDeliveryStatus | null>(null)
  const [notes, setNotes] = React.useState("")

  // Separate deliveries by type
  const internalDeliveries = deliveries.filter((d) => d.type === "INTERNAL")
  const externalDeliveries = deliveries.filter((d) => d.type === "EXTERNAL")

  const handleSubmit = async () => {
    if (!selectedStatus) {
      toast.error("Please select a status")
      return
    }

    const internalIds = internalDeliveries.map((d) => d.id)
    const externalIds = externalDeliveries.map((d) => d.id)

    console.log("[BulkStatusUpdateDialog] Submitting bulk update:", {
      internalDeliveries: internalDeliveries,
      externalDeliveries: externalDeliveries,
      internalIds,
      externalIds,
      selectedStatus,
      notes,
    })

    setIsLoading(true)
    try {
      const result = await bulkUpdateDeliveryStatus({
        // Pass both internal and external IDs separately
        internalDeliveryIds: internalIds,
        externalDeliveryIds: externalIds,
        newInternalStatus: selectedStatus,
        notes: notes || undefined,
      })

      console.log("[BulkStatusUpdateDialog] Bulk update result:", result)

      if (result.success && result.data) {
        const { successCount, failedCount, errors } = result.data

        // Log errors to console for debugging
        if (errors && errors.length > 0) {
          console.error("[BulkStatusUpdateDialog] Failed updates:", errors)
        }

        if (failedCount === 0) {
          toast.success(`Successfully updated ${successCount} parcels`)
        } else {
          // Show detailed error info
          const errorDetails =
            errors?.map((e) => `${e.id}: ${e.error}`).join(", ") ||
            "Unknown errors"
          console.error("[BulkStatusUpdateDialog] Error details:", errorDetails)
          toast.warning(
            `Updated ${successCount} parcels, ${failedCount} failed. Check console for details.`
          )
        }
        onOpenChange(false)
        onSuccess?.()
        router.refresh()
      } else {
        toast.error(result.error || "Failed to update parcels")
      }
    } catch (error) {
      console.error("[BulkStatusUpdateDialog] Caught error:", error)
      toast.error("An error occurred while updating parcels")
    } finally {
      setIsLoading(false)
    }
  }

  // Check if selected status is a terminal status
  const isTerminalSuccess =
    selectedStatus && DELIVERED_STATUSES.includes(selectedStatus)
  const isTerminalFailure =
    selectedStatus && RETURN_STATUSES.includes(selectedStatus)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Bulk Update Status</DialogTitle>
          <DialogDescription>
            Update status for {deliveries.length} selected parcel
            {deliveries.length > 1 ? "s" : ""}.
            {internalDeliveries.length > 0 && externalDeliveries.length > 0 && (
              <span className="block mt-1 text-xs">
                ({internalDeliveries.length} internal,{" "}
                {externalDeliveries.length} external)
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="status">New Status</Label>
            <Select
              value={selectedStatus || ""}
              onValueChange={(value) =>
                setSelectedStatus(value as InternalDeliveryStatus)
              }
            >
              <SelectTrigger id="status">
                <SelectValue placeholder="Select new status..." />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {STATUS_GROUPS.map((group) => (
                  <React.Fragment key={group.label}>
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                      {group.label}
                    </div>
                    {group.statuses.map((status) => (
                      <SelectItem key={status} value={status}>
                        <div className="flex items-center gap-2">
                          <div
                            className={`h-2 w-2 rounded-full bg-${STATUS_DISPLAY[status].color}-500`}
                          />
                          {STATUS_DISPLAY[status].label}
                        </div>
                      </SelectItem>
                    ))}
                  </React.Fragment>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Show warning for terminal statuses */}
          {isTerminalSuccess && (
            <div className="rounded-md bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
              <strong>Note:</strong> This will mark the orders as COMPLETED and
              compute seller benefits for withdrawal.
            </div>
          )}

          {isTerminalFailure && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              <strong>Note:</strong> This will mark the orders as RETURNED and
              void any existing seller benefits.
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add notes for this status update..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading || !selectedStatus}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update {deliveries.length} Parcel
            {deliveries.length > 1 ? "s" : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
