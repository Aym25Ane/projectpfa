import type { TicketDetail } from "../types"

import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

interface TicketMessageThreadProps {
  messages: TicketDetail["messages"]
  currentUserId: string
  dictionary?: {
    emptyState?: string
    internalNote?: string
  }
}

export function TicketMessageThread({
  messages,
  currentUserId,
  dictionary,
}: TicketMessageThreadProps) {
  if (messages.length === 0) {
    return (
      <Card className="border border-dashed border-muted-foreground/40 bg-muted/10">
        <CardContent className="space-y-2 p-6 text-center text-sm text-muted-foreground">
          <p>
            {dictionary?.emptyState ??
              "No messages yet. Start the conversation below."}
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4" dir="ltr">
      {messages.map((message) => {
        const isCurrentUser = message.author.id === currentUserId
        const bubbleClasses = cn(
          "relative max-w-[75%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm",
          isCurrentUser
            ? "ml-auto bg-emerald-500 text-emerald-50 after:absolute after:-right-1.5 after:bottom-0 after:h-3 after:w-3 after:translate-y-1/2 after:rotate-45 after:rounded-sm after:bg-emerald-500"
            : "bg-muted text-foreground after:absolute after:-left-1.5 after:bottom-0 after:h-3 after:w-3 after:translate-y-1/2 after:rotate-45 after:rounded-sm after:bg-muted"
        )

        const containerClasses = cn(
          "flex gap-2",
          isCurrentUser ? "justify-end" : "justify-start"
        )
        const wrapperClasses = cn(
          "flex max-w-[75%] flex-col",
          isCurrentUser ? "items-end" : "items-start"
        )
        const timestampClasses = cn(
          "mt-2 text-[10px] font-medium uppercase tracking-wider",
          isCurrentUser ? "text-emerald-50/80" : "text-muted-foreground/70"
        )

        return (
          <div key={message.id} className={containerClasses}>
            <div className={wrapperClasses}>
              {!isCurrentUser ? (
                <span className="mb-1 text-xs font-semibold text-muted-foreground">
                  {`${message.author.firstName} ${message.author.lastName}`}
                </span>
              ) : null}
              {message.isInternal ? (
                <Badge
                  variant="outline"
                  className="mb-2 self-start border-dashed text-[10px] uppercase tracking-widest"
                >
                  {dictionary?.internalNote ?? "Internal note"}
                </Badge>
              ) : null}
              <div className={bubbleClasses}>
                <p className="whitespace-pre-line break-words">
                  {message.content}
                </p>
                <span
                  className={cn(timestampClasses, "flex justify-end gap-1")}
                >
                  {formatRelativeTime(message.createdAt)}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
