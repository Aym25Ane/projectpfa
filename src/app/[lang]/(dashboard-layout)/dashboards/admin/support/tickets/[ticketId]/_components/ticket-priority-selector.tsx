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

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
] as const

interface TicketPrioritySelectorProps {
  ticketId: string
  currentPriority: string
  dictionary?: {
    label?: string
    placeholder?: string
    options?: Partial<Record<string, string>>
    success?: string
    error?: string
  }
}

export function TicketPrioritySelector({
  ticketId,
  currentPriority,
  dictionary,
}: TicketPrioritySelectorProps) {
  const [isPending, startTransition] = useTransition()

  const handleChange = (value: string) => {
    if (value === currentPriority) return

    startTransition(async () => {
      const result = await updateTicket({
        id: ticketId,
        priority: value as any,
      })

      if (!result.success) {
        toast.error(
          result.error ?? dictionary?.error ?? "Failed to update priority"
        )
        return
      }

      toast.success(dictionary?.success ?? "Priority updated")
    })
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          {dictionary?.label ?? "Priority"}
        </label>
        <Select
          onValueChange={handleChange}
          defaultValue={currentPriority}
          disabled={isPending}
        >
          <SelectTrigger className="h-12 rounded-xl border-border bg-background/80 text-sm">
            <SelectValue
              placeholder={dictionary?.placeholder ?? "Select priority"}
            />
          </SelectTrigger>
          <SelectContent>
            {PRIORITY_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {dictionary?.options?.[option.value] ?? option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRIORITY_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending || option.value === currentPriority}
            onClick={() => handleChange(option.value)}
            className={cn(
              "rounded-full border-border/60 bg-background/90 text-xs",
              option.value === currentPriority &&
                "border-primary/60 bg-primary/10 text-primary"
            )}
          >
            {option.value === currentPriority && isPending ? (
              <Loader2 className="mr-2 size-3.5 animate-spin" />
            ) : null}
            {dictionary?.options?.[option.value] ?? option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
