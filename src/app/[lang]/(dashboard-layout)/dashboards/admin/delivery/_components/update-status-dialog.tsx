"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { updateDeliveryStatus } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"
import type { DeliveryOrderWithRelations } from "../_lib/queries"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { getErrorMessage } from "@/lib/handle-error"
import { getLocalizedDeliveryStatusLabel } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import { useDashboardDeliveryI18n } from "@/components/delivery/dashboard-delivery-i18n-provider"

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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { DeliveryStatusBadge } from "./delivery-status-badge"

// Group statuses by category for easier selection (using actual enum values)
const STATUS_GROUPS: Record<string, InternalDeliveryStatus[]> = {
  "Initial Stages": ["WAITING_PICKUP", "PRE_PICKED_UP", "PICKED_UP"],
  "In Transit": [
    "SENT",
    "SENT_TO_AGENCY",
    "RECEIVED",
    "RECEIVED_IN_AGENCY",
    "DISTRIBUTION",
  ],
  "Active Delivery": [
    "IN_PROGRESS",
    "SCHEDULED",
    "SCHEDULED_TODAY",
    "OUT_OF_AREA",
  ],
  "Communication Issues": [
    "NO_ANSWER",
    "NO_ANSWER_DAY_2",
    "NO_ANSWER_DAY_3",
    "UNREACHABLE",
    "VOICEMAIL",
    "PHONE_NUMBER_ERROR",
    "NO_ADDRESS",
  ],
  "Team Follow-up": [
    "NO_ANSWER_TEAM",
    "UNREACHABLE_TEAM",
    "VOICEMAIL_TEAM",
    "CANCELLED_TEAM",
    "POSTPONED_TEAM",
    "CUSTOMER_INTERESTED",
  ],
  "Delivery Attempts": [
    "NO_ANSWER_WITH_MOVE",
    "NO_ANSWER_WITH_MOVE_DAY_2",
    "NO_ANSWER_WITH_MOVE_DAY_3",
    "POSTPONED",
  ],
  "Terminal - Success": ["DELIVERED"],
  "Terminal - Failure": [
    "RETURNED",
    "CANCELLED",
    "REFUSED",
    "DAMAGED",
    "BAM_SEIZED",
  ],
  "Payment & Finance": ["PAID", "NOT_PAID", "INVOICED", "REIMBURSED"],
}

interface UpdateStatusDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deliveryOrder: DeliveryOrderWithRelations
  dictionary?: Record<string, any>
}

export function UpdateStatusDialog({
  open,
  onOpenChange,
  deliveryOrder,
  dictionary,
}: UpdateStatusDialogProps) {
  const { locale, dictionary: deliveryDictionary } = useDashboardDeliveryI18n()
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()
  const [selectedStatus, setSelectedStatus] =
    React.useState<InternalDeliveryStatus | null>(null)
  const [notes, setNotes] = React.useState("")

  const handleSubmit = () => {
    if (!selectedStatus) {
      toast.error(dictionary?.selectError ?? "Please select a status")
      return
    }

    startTransition(async () => {
      try {
        const result = await updateDeliveryStatus({
          deliveryOrderId: deliveryOrder.id,
          newInternalStatus: selectedStatus,
          notes: notes.trim() || undefined,
        })

        if (result.success) {
          toast.success(dictionary?.success ?? "Status updated successfully")
          onOpenChange(false)
          router.refresh()
        } else {
          toast.error(result.error ?? dictionary?.error ?? "Failed to update status")
        }
      } catch (error) {
        toast.error(getErrorMessage(error))
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{dictionary?.title ?? "Update Delivery Status"}</DialogTitle>
          <DialogDescription>
            {(dictionary?.description ??
              "Update the status for tracking #{trackingNumber}")
              .replace(
                "{trackingNumber}",
                deliveryOrder.trackingNumber || "N/A"
              )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>{dictionary?.currentStatus ?? "Current Status"}</Label>
            <DeliveryStatusBadge
              status={deliveryOrder.currentInternalStatus}
              size="lg"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-status">
              {dictionary?.newStatus ?? "New Status"}
            </Label>
            <Select
              value={selectedStatus ?? ""}
              onValueChange={(value) =>
                setSelectedStatus(value as InternalDeliveryStatus)
              }
            >
              <SelectTrigger id="new-status" className="w-full">
                <SelectValue
                  placeholder={
                    dictionary?.selectPlaceholder ?? "Select new status..."
                  }
                />
              </SelectTrigger>
              <SelectContent className="max-h-80 min-w-[350px]">
                {Object.entries(STATUS_GROUPS).map(([group, statuses]) => (
                  <SelectGroup key={group}>
                    <SelectLabel className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                      {dictionary?.groups?.[
                        group === "Initial Stages"
                          ? "initialStages"
                          : group === "In Transit"
                            ? "inTransit"
                            : group === "Active Delivery"
                              ? "activeDelivery"
                              : group === "Communication Issues"
                                ? "communicationIssues"
                                : group === "Team Follow-up"
                                  ? "teamFollowUp"
                                  : group === "Delivery Attempts"
                                    ? "deliveryAttempts"
                                    : group === "Terminal - Success"
                                      ? "terminalSuccess"
                                      : group === "Terminal - Failure"
                                        ? "terminalFailure"
                                        : "paymentFinance"
                      ] ?? group}
                    </SelectLabel>
                    {statuses.map((status) => {
                      const config = DELIVERY_STATUS_CONFIG[status]
                      if (!config) return null
                      return (
                        <SelectItem
                          key={status}
                          value={status}
                          disabled={
                            status === deliveryOrder.currentInternalStatus
                          }
                          className="py-2"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: config.color }}
                            />
                            <span className="truncate">
                              {getLocalizedDeliveryStatusLabel(
                                status,
                                locale,
                                deliveryDictionary
                              )}
                            </span>
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">{dictionary?.notes ?? "Notes (Optional)"}</Label>
            <Textarea
              id="notes"
              placeholder={
                dictionary?.notesPlaceholder ??
                "Add notes about this status change..."
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {dictionary?.cancel ?? "Cancel"}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedStatus || isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {dictionary?.submit ?? "Update Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
