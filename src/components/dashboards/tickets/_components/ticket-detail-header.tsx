import type { LocaleType } from "@/types"
import type { TicketDetail } from "../types"

import { formatDate, formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

interface TicketDetailHeaderProps {
  ticket: TicketDetail
  className?: string
  showDescription?: boolean
  dictionary?: {
    meta?: string
  }
  locale?: LocaleType
}

export function TicketDetailHeader({
  ticket,
  className,
  showDescription = false,
  dictionary,
  locale,
}: TicketDetailHeaderProps) {
  const description = ticket.description?.trim()
  const resolvedLocale = locale ?? "en-US"
  const metaTemplate =
    dictionary?.meta ?? "Last updated {relative} · Opened {date}"
  const metaText = metaTemplate
    .replace("{relative}", formatRelativeTime(ticket.updatedAt, resolvedLocale))
    .replace("{date}", formatDate(ticket.createdAt, undefined, resolvedLocale))

  return (
    <div className={cn("space-y-2", className)}>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        {ticket.title}
      </h1>
      <p className="text-sm text-muted-foreground">{metaText}</p>
      {showDescription && description ? (
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground/90">
          {description}
        </p>
      ) : null}
    </div>
  )
}
