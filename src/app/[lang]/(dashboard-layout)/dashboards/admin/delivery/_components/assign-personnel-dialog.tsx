"use client"

import * as React from "react"
import { toast } from "sonner"
import { Loader2, UserPlus } from "lucide-react"

import type { UnifiedDelivery } from "../_lib/unified-queries"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
  assignPersonnelToDelivery,
  getDeliveryPersonnelForAssignment,
} from "../_lib/actions"

type Personnel = Awaited<
  ReturnType<typeof getDeliveryPersonnelForAssignment>
>[number]

interface AssignPersonnelDialogProps {
  delivery: UnifiedDelivery | null
  open: boolean
  onOpenChange: (open: boolean) => void
  warehouseId?: number
}

export function AssignPersonnelDialog({
  delivery,
  open,
  onOpenChange,
  warehouseId,
}: AssignPersonnelDialogProps) {
  const [personnel, setPersonnel] = React.useState<Personnel[]>([])
  const [selectedPersonnelId, setSelectedPersonnelId] =
    React.useState<string>("")
  const [notes, setNotes] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  // Load personnel when dialog opens
  React.useEffect(() => {
    if (open && delivery) {
      setIsLoading(true)
      getDeliveryPersonnelForAssignment(warehouseId ?? delivery.warehouseId)
        .then(setPersonnel)
        .finally(() => setIsLoading(false))

      // Reset form
      setSelectedPersonnelId("")
      setNotes("")
    }
  }, [open, delivery, warehouseId])

  const handleAssign = async () => {
    if (!delivery || !selectedPersonnelId) return

    setIsSubmitting(true)
    try {
      const result = await assignPersonnelToDelivery({
        internalDeliveryId: delivery.id,
        personnelId: selectedPersonnelId,
        notes,
      })

      if (result.success) {
        const selectedPerson = personnel.find(
          (p) => p.id === selectedPersonnelId
        )
        toast.success(
          `Assigned to ${selectedPerson?.user.firstName} ${selectedPerson?.user.lastName}`
        )
        onOpenChange(false)
      } else {
        toast.error(result.error || "Failed to assign personnel")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!delivery) return null

  const availablePersonnel = personnel.filter((p) => p.isActive)
  const onDutyPersonnel = availablePersonnel.filter((p) => p.isOnDuty)
  const offDutyPersonnel = availablePersonnel.filter((p) => !p.isOnDuty)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Assign Delivery Personnel
          </DialogTitle>
          <DialogDescription>
            Assign a delivery personnel to{" "}
            <span className="font-mono font-medium">
              {delivery.deliveryNumber}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Delivery Info */}
          <div className="rounded-lg border bg-muted/50 p-3">
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order:</span>
                <span className="font-medium">{delivery.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Recipient:</span>
                <span className="font-medium">{delivery.recipientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">City:</span>
                <span className="font-medium">{delivery.recipientCity}</span>
              </div>
              {delivery.codAmount && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">COD Amount:</span>
                  <span className="font-semibold text-green-600">
                    {delivery.codAmount.toFixed(2)} MAD
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Personnel Selection */}
          <div className="space-y-2">
            <Label>Select Personnel</Label>
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : availablePersonnel.length === 0 ? (
              <div className="text-center py-4 text-sm text-muted-foreground">
                No delivery personnel available for this warehouse.
              </div>
            ) : (
              <Select
                value={selectedPersonnelId}
                onValueChange={setSelectedPersonnelId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a delivery personnel..." />
                </SelectTrigger>
                <SelectContent>
                  {onDutyPersonnel.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                        On Duty
                      </div>
                      {onDutyPersonnel.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={p.user.image || undefined} />
                              <AvatarFallback className="text-[10px]">
                                {p.user.firstName?.[0]}
                                {p.user.lastName?.[0]}
                              </AvatarFallback>
                            </Avatar>
                            <span>
                              {p.user.firstName} {p.user.lastName}
                            </span>
                            {p.isAvailable && (
                              <Badge
                                variant="outline"
                                className="ml-auto text-[10px] text-green-600 border-green-300"
                              >
                                Available
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  )}
                  {offDutyPersonnel.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                        Off Duty
                      </div>
                      {offDutyPersonnel.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={p.user.image || undefined} />
                              <AvatarFallback className="text-[10px]">
                                {p.user.firstName?.[0]}
                                {p.user.lastName?.[0]}
                              </AvatarFallback>
                            </Avatar>
                            <span>
                              {p.user.firstName} {p.user.lastName}
                            </span>
                            <Badge
                              variant="outline"
                              className="ml-auto text-[10px] text-muted-foreground"
                            >
                              Off Duty
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes for the assignment..."
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAssign}
            disabled={!selectedPersonnelId || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Assigning...
              </>
            ) : (
              <>
                <UserPlus className="mr-2 h-4 w-4" />
                Assign
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
