"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { formatPrice } from "@/lib/format"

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
import { ScrollArea } from "@/components/ui/scroll-area"
import { updateOrderItemPrice } from "../../_lib/actions"

interface EditOrderItemPricesDialogProps {
  order: OrderWithRelations | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type EditableItem = {
  id: number
  name: string
  variant: string
  quantity: number
  originalPrice: number
  editedPrice: string
}

export function EditOrderItemPricesDialog({
  order,
  open,
  onOpenChange,
}: EditOrderItemPricesDialogProps) {
  const router = useRouter()
  const [items, setItems] = React.useState<EditableItem[]>([])
  const [isSaving, startSavingTransition] = React.useTransition()

  React.useEffect(() => {
    if (!order || !open) return

    setItems(
      order.orderItems.map((item) => ({
        id: item.id,
        name: item.productVariantAssignment.product.name,
        variant: item.productVariantAssignment.productVariant.name,
        quantity: item.quantity,
        originalPrice: item.price,
        editedPrice: item.price.toString(),
      }))
    )
  }, [order, open])

  const changedItems = React.useMemo(
    () =>
      items.filter((item) => {
        const numericPrice = Number(item.editedPrice)
        if (!Number.isFinite(numericPrice)) return false
        return Math.abs(numericPrice - item.originalPrice) > 0.0001
      }),
    [items]
  )

  const handleSave = () => {
    if (!order) return

    startSavingTransition(async () => {
      if (changedItems.length === 0) {
        toast.info("No price changes to save")
        return
      }

      for (const item of changedItems) {
        const nextPrice = Number(item.editedPrice)
        if (!Number.isFinite(nextPrice) || nextPrice < 0) {
          toast.error(`Invalid price for ${item.name}`)
          return
        }
      }

      for (const item of changedItems) {
        const result = await updateOrderItemPrice({
          orderItemId: item.id,
          price: Number(item.editedPrice),
        })

        if (result.error) {
          toast.error(result.error)
          return
        }
      }

      toast.success(`Updated ${changedItems.length} product price(s)`)
      router.refresh()
      onOpenChange(false)
    })
  }

  const currentTotal = React.useMemo(
    () =>
      items.reduce((sum, item) => {
        const price = Number(item.editedPrice)
        if (!Number.isFinite(price) || price < 0) return sum
        return sum + price * item.quantity
      }, 0),
    [items]
  )

  if (!order) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Product Prices</DialogTitle>
          <DialogDescription>
            Order #{order.orderNumber} • Update seller prices per product.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[420px] pr-4">
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="rounded-md border p-3">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.variant} • Qty: {item.quantity}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Current: {formatPrice(item.originalPrice)}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`price-${item.id}`}>New price</Label>
                  <Input
                    id={`price-${item.id}`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.editedPrice}
                    onChange={(event) => {
                      const nextValue = event.target.value
                      setItems((prev) =>
                        prev.map((entry) =>
                          entry.id === item.id
                            ? { ...entry, editedPrice: nextValue }
                            : entry
                        )
                      )
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter className="justify-between gap-2 sm:justify-between">
          <div className="text-sm text-muted-foreground">
            Updated items total: <span className="font-medium">{formatPrice(currentTotal)}</span>
          </div>
          <Button onClick={handleSave} disabled={isSaving || changedItems.length === 0}>
            {isSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Save Prices
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
