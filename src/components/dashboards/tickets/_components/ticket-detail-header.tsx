import type { TicketDetail } from "../types"

import { formatDate, formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

interface TicketDetailHeaderProps {
  ticket: TicketDetail
  className?: string
  showDescription?: boolean
}

export function TicketDetailHeader({
  ticket,
  className,
  showDescription = false,
}: TicketDetailHeaderProps) {
  const description = ticket.description?.trim()

  return (
    <div className={cn("space-y-2", className)}>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        {ticket.title}
      </h1>
      <p className="text-sm text-muted-foreground">
        Last updated {formatRelativeTime(ticket.updatedAt)} · Opened{" "}
        {formatDate(ticket.createdAt)}
      </p>
      {showDescription && description ? (
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground/90">
          {description}
        </p>
      ) : null}
    </div>
  )
}
