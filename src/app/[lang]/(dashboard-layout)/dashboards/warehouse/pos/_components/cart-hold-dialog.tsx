"use client"

import * as React from "react"
import { Clock3, Users } from "lucide-react"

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

export interface HoldCartFormValues {
  customerName?: string
  customerPhone?: string
  notes?: string
  expiresInMinutes: number
}

interface CartHoldDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: HoldCartFormValues) => void
  isSaving: boolean
  isUpdate: boolean
  cartSummary: {
    totalItems: number
    totalPrice: number
  }
  defaultValues: HoldCartFormValues
}

const HOLD_DURATION_OPTIONS = [
  { label: "15 minutes", value: 15 },
  { label: "30 minutes", value: 30 },
  { label: "1 hour", value: 60 },
  { label: "2 hours", value: 120 },
]

export function CartHoldDialog({
  open,
  onOpenChange,
  onSubmit,
  isSaving,
  isUpdate,
  cartSummary,
  defaultValues,
}: CartHoldDialogProps) {
  const [formState, setFormState] =
    React.useState<HoldCartFormValues>(defaultValues)

  React.useEffect(() => {
    if (open) {
      setFormState(defaultValues)
    }
  }, [defaultValues, open])

  const onFieldChange = React.useCallback(
    <K extends keyof HoldCartFormValues>(
      key: K,
      value: HoldCartFormValues[K]
    ) => {
      setFormState((prev) => ({
        ...prev,
        [key]: value,
      }))
    },
    []
  )

  const onDialogSubmit = React.useCallback(() => {
    onSubmit(formState)
  }, [formState, onSubmit])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isUpdate ? "Update waiting customer" : "Place cart on hold"}
          </DialogTitle>
          <DialogDescription>
            Reserve the selected items for another customer while you continue
            working.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border bg-muted/30 p-3 text-sm flex items-center justify-between">
            <div>
              <p className="font-semibold">{cartSummary.totalItems} items</p>
              <p className="text-muted-foreground text-xs">
                Total {cartSummary.totalPrice.toFixed(2)} MAD
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock3 className="h-4 w-4" />
              Hold duration applies per cart
            </div>
          </div>

          <div className="grid gap-3">
            <Label htmlFor="customerName" className="flex items-center gap-2">
              <Users className="h-4 w-4" /> Customer name
            </Label>
            <Input
              id="customerName"
              placeholder="Walk-in customer"
              value={formState.customerName ?? ""}
              onChange={(event) =>
                onFieldChange("customerName", event.target.value)
              }
            />
          </div>

          <div className="grid gap-3">
            <Label htmlFor="customerPhone">Customer phone</Label>
            <Input
              id="customerPhone"
              placeholder="06 00 00 00 00"
              value={formState.customerPhone ?? ""}
              onChange={(event) =>
                onFieldChange("customerPhone", event.target.value)
              }
            />
          </div>

          <div className="grid gap-3">
            <Label htmlFor="notes">Internal notes</Label>
            <Textarea
              id="notes"
              placeholder="Add reminders or context for teammates"
              rows={3}
              value={formState.notes ?? ""}
              onChange={(event) => onFieldChange("notes", event.target.value)}
            />
          </div>

          <div className="grid gap-3">
            <Label>Hold duration</Label>
            <Select
              value={String(formState.expiresInMinutes)}
              onValueChange={(value) =>
                onFieldChange("expiresInMinutes", Number(value))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent>
                {HOLD_DURATION_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={String(option.value)}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button onClick={onDialogSubmit} disabled={isSaving}>
            {isSaving ? "Saving..." : isUpdate ? "Update hold" : "Save hold"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
