"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { updateTicket } from "@/components/dashboards/tickets"

const STATUS_OPTIONS = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_USER", label: "Waiting for customer" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
] as const

interface TicketStatusSelectorProps {
  ticketId: string
  currentStatus: string
  dictionary?: {
    label?: string
    placeholder?: string
    options?: Partial<Record<string, string>>
    success?: string
    error?: string
  }
}

export function TicketStatusSelector({
  ticketId,
  currentStatus,
  dictionary,
}: TicketStatusSelectorProps) {
  const [isPending, startTransition] = useTransition()

  const handleChange = (value: string) => {
    if (value === currentStatus) return

    startTransition(async () => {
      const result = await updateTicket({ id: ticketId, status: value as any })

      if (!result.success) {
        toast.error(
          result.error ?? dictionary?.error ?? "Failed to update status"
        )
        return
      }

      toast.success(dictionary?.success ?? "Status updated")
    })
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          {dictionary?.label ?? "Status"}
        </label>
        <Select
          onValueChange={handleChange}
          defaultValue={currentStatus}
          disabled={isPending}
        >
          <SelectTrigger className="h-12 rounded-xl border-border bg-background/80 text-sm">
            <SelectValue
              placeholder={dictionary?.placeholder ?? "Select status"}
            />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {dictionary?.options?.[option.value] ?? option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending || option.value === currentStatus}
            onClick={() => handleChange(option.value)}
            className={cn(
              "rounded-full border-border/60 bg-background/90 text-xs",
              option.value === currentStatus &&
                "border-primary/60 bg-primary/10 text-primary"
            )}
          >
            {option.value === currentStatus && isPending ? (
              <Loader2 className="mr-2 size-3.5 animate-spin" />
            ) : null}
            {dictionary?.options?.[option.value] ?? option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
