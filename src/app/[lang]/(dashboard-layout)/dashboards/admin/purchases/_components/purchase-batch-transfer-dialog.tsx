"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowRightLeft, Loader2, Warehouse } from "lucide-react"

import type { Warehouse as TransferWarehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/types"
import type { AdminDashboardDictionary } from "@/types"

import { transferPurchaseBatchStock } from "../_lib/actions"
import { formatCurrency } from "@/lib/utils"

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

interface PurchaseBatchTransferDialogProps {
  batch: {
    id: number
    totalPrice: number
    purchases: Array<{
      quantity: number
    }>
  }
  warehouses: TransferWarehouse[]
  open: boolean
  onOpenChange: (open: boolean) => void
  dictionary: AdminDashboardDictionary["purchases"]["list"]["table"]["transferDialog"]
}

export function PurchaseBatchTransferDialog({
  batch,
  warehouses,
  open,
  onOpenChange,
  dictionary,
}: PurchaseBatchTransferDialogProps) {
  const router = useRouter()
  const [selectedWarehouseId, setSelectedWarehouseId] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    if (!open) {
      setSelectedWarehouseId("")
      setNotes("")
    }
  }, [open])

  const totalItems = batch.purchases.length
  const totalQuantity = batch.purchases.reduce(
    (sum, purchase) => sum + purchase.quantity,
    0
  )

  const handleSubmit = () => {
    if (!selectedWarehouseId) {
      toast.error(dictionary.toasts.selectWarehouse)
      return
    }

    startTransition(async () => {
      const result = await transferPurchaseBatchStock({
        batchId: batch.id,
        warehouseId: Number(selectedWarehouseId),
        notes: notes.trim() || undefined,
      })

      if (!result.success) {
        toast.error(result.error || dictionary.toasts.failed)
        return
      }

      toast.success(result.message || dictionary.toasts.success)
      onOpenChange(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5" />
            {dictionary.title}
          </DialogTitle>
          <DialogDescription>
            {dictionary.description.replace("{id}", batch.id.toString())}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-medium">
                {dictionary.summary.batchLabel.replace(
                  "{id}",
                  batch.id.toString()
                )}
              </div>
              <Badge variant="outline">
                {dictionary.summary.items.replace(
                  "{count}",
                  totalItems.toString()
                )}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-muted-foreground">
                  {dictionary.summary.totalQuantity}
                </div>
                <div className="font-medium">{totalQuantity}</div>
              </div>
              <div>
                <div className="text-muted-foreground">
                  {dictionary.summary.totalPrice}
                </div>
                <div className="font-medium">
                  {formatCurrency(batch.totalPrice)}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`purchase-transfer-warehouse-${batch.id}`}>
              {dictionary.fields.warehouse}
            </Label>
            <Select
              value={selectedWarehouseId}
              onValueChange={setSelectedWarehouseId}
            >
              <SelectTrigger id={`purchase-transfer-warehouse-${batch.id}`}>
                <SelectValue placeholder={dictionary.fields.warehousePlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((warehouse) => (
                  <SelectItem
                    key={warehouse.id}
                    value={warehouse.id.toString()}
                  >
                    <div className="flex items-center gap-2">
                      <Warehouse className="h-4 w-4" />
                      <span>{warehouse.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`purchase-transfer-notes-${batch.id}`}>
              {dictionary.fields.notes}
            </Label>
            <Textarea
              id={`purchase-transfer-notes-${batch.id}`}
              placeholder={dictionary.fields.notesPlaceholder}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              disabled={isPending}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {dictionary.actions.cancel}
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isPending || warehouses.length === 0}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isPending
              ? dictionary.actions.transferring
              : dictionary.actions.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
