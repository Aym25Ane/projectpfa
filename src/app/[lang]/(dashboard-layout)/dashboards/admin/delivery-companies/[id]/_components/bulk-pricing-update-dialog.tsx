"use client"

import * as React from "react"
import { toast } from "sonner"
import { DollarSign } from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { bulkUpdateDeliveryFeePricing } from "../../../deliveryFee/_lib/actions"

interface BulkPricingUpdateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedIds?: number[]
  companyId?: number
  totalCount?: number
  onSuccess?: () => void
}

export function BulkPricingUpdateDialog({
  open,
  onOpenChange,
  selectedIds,
  companyId,
  totalCount,
  onSuccess,
}: BulkPricingUpdateDialogProps) {
  const isAllMode = !!companyId
  const count = isAllMode ? (totalCount ?? 0) : (selectedIds?.length ?? 0)
  const [isPending, startTransition] = React.useTransition()

  // Which fields to update (checkboxes)
  const [updateFee, setUpdateFee] = React.useState(true)
  const [updateReturnFee, setUpdateReturnFee] = React.useState(true)
  const [updateLocalFee, setUpdateLocalFee] = React.useState(false)

  // Field values
  const [fee, setFee] = React.useState("")
  const [returnFee, setReturnFee] = React.useState("")
  const [localFee, setLocalFee] = React.useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!updateFee && !updateReturnFee && !updateLocalFee) {
      toast.error("Select at least one field to update")
      return
    }

    startTransition(async () => {
      const input: {
        ids?: number[]
        companyId?: number
        fee?: number
        returnFee?: number
        localFee?: number | null
      } = isAllMode ? { companyId } : { ids: selectedIds }

      if (updateFee) {
        const val = parseFloat(fee)
        if (isNaN(val) || val < 0) {
          toast.error("Delivery fee must be a positive number")
          return
        }
        input.fee = val
      }

      if (updateReturnFee) {
        const val = parseFloat(returnFee)
        if (isNaN(val) || val < 0) {
          toast.error("Return fee must be a positive number")
          return
        }
        input.returnFee = val
      }

      if (updateLocalFee) {
        if (localFee.trim() === "") {
          input.localFee = null
        } else {
          const val = parseFloat(localFee)
          if (isNaN(val) || val < 0) {
            toast.error("Local fee must be a positive number")
            return
          }
          input.localFee = val
        }
      }

      const result = await bulkUpdateDeliveryFeePricing(input)

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success(
        `Updated pricing for ${result.data?.updated ?? count} cities`
      )
      onOpenChange(false)
      onSuccess?.()
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Update Pricing
          </DialogTitle>
          <DialogDescription>
            Update pricing for{" "}
            {isAllMode
              ? `all ${count} cities`
              : `${count} selected ${count === 1 ? "city" : "cities"}`}
            . Only checked fields will be updated.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Delivery Fee */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="update-fee"
                checked={updateFee}
                onCheckedChange={(checked) => setUpdateFee(!!checked)}
              />
              <Label htmlFor="update-fee" className="font-medium">
                Delivery Fee (DH)
              </Label>
            </div>
            {updateFee && (
              <Input
                type="number"
                min={0}
                step="0.01"
                placeholder="e.g. 40"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                required={updateFee}
              />
            )}
          </div>

          {/* Return Fee */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="update-return-fee"
                checked={updateReturnFee}
                onCheckedChange={(checked) => setUpdateReturnFee(!!checked)}
              />
              <Label htmlFor="update-return-fee" className="font-medium">
                Return Fee (DH)
              </Label>
            </div>
            {updateReturnFee && (
              <Input
                type="number"
                min={0}
                step="0.01"
                placeholder="e.g. 10"
                value={returnFee}
                onChange={(e) => setReturnFee(e.target.value)}
                required={updateReturnFee}
              />
            )}
          </div>

          {/* Local Fee */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="update-local-fee"
                checked={updateLocalFee}
                onCheckedChange={(checked) => setUpdateLocalFee(!!checked)}
              />
              <Label htmlFor="update-local-fee" className="font-medium">
                Local Fee (DH)
              </Label>
            </div>
            {updateLocalFee && (
              <Input
                type="number"
                min={0}
                step="0.01"
                placeholder="Leave empty to clear"
                value={localFee}
                onChange={(e) => setLocalFee(e.target.value)}
              />
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Updating..." : "Update Pricing"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
