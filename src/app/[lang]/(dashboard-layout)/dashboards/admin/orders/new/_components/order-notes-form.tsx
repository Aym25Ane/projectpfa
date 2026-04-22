"use client"

import * as React from "react"
import { FileText } from "lucide-react"

import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface OrderNotesFormProps {
  value: string
  onChange: (value: string) => void
  dictionary?: {
    label?: string
    placeholder?: string
  }
}

export function OrderNotesForm({
  value,
  onChange,
  dictionary,
}: OrderNotesFormProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="order-notes" className="flex items-center gap-2">
        <FileText className="h-4 w-4" />
        {dictionary?.label ?? "Notes (Optional)"}
      </Label>
      <Textarea
        id="order-notes"
        placeholder={
          dictionary?.placeholder ??
          "Add any special instructions, delivery notes, or comments about this order..."
        }
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="resize-none"
      />
    </div>
  )
}
