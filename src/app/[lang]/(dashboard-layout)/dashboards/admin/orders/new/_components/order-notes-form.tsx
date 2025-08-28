"use client"

import * as React from "react"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { FileText } from "lucide-react"

interface OrderNotesFormProps {
  value: string
  onChange: (value: string) => void
}

export function OrderNotesForm({ value, onChange }: OrderNotesFormProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="order-notes" className="flex items-center gap-2">
        <FileText className="h-4 w-4" />
        Order Notes (Optional)
      </Label>
      <Textarea
        id="order-notes"
        placeholder="Add any special instructions, delivery notes, or comments about this order..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="resize-none"
      />
      <p className="text-xs text-muted-foreground">
        These notes will be visible to warehouse staff and delivery personnel
      </p>
    </div>
  )
}
