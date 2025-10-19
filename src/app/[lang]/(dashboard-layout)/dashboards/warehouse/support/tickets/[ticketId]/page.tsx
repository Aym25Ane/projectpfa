import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { MessageCircle } from "lucide-react"

import type { TicketDetail } from "./types"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  TicketDetailHeader,
  TicketMessageThread,
  TicketPriorityBadge,
  TicketReplyForm,
  TicketStatusBadge,
  getTicketById,
} from "@/components/dashboards/tickets"
import { Shell } from "@/components/shell"

interface WarehouseTicketDetailPageProps {
  params: Promise<{
    ticketId: string
  }>
}

export default async function WarehouseTicketDetailPage({
  params,
}: WarehouseTicketDetailPageProps) {
  const { ticketId } = await params
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/auth/sign-in")
  }

  const ticket = (await getTicketById(
    ticketId,
    session.user.id
  )) as TicketDetail | null

  if (!ticket) {
    notFound()
  }

  if (ticket.userId !== session.user.id) {
    notFound()
  }

  const visibleMessages = ticket.messages.filter(
    (message) => !message.isInternal
  )
  const isClosed = ticket.status === "CLOSED"
  const caseNumber = `#${ticket.id.slice(-6).toUpperCase()}`
  const openedBy = `${ticket.user.firstName} ${ticket.user.lastName}`

  const descriptionText = ticket.description.trim()

  const descriptionMessage = descriptionText
    ? {
        id: `ticket-${ticket.id}-description`,
        content: descriptionText,
        isInternal: false,
        ticketId: ticket.id,
        authorId: ticket.user.id,
        createdAt: ticket.createdAt,
        updatedAt: ticket.createdAt,
        author: {
          id: ticket.user.id,
          firstName: ticket.user.firstName,
          lastName: ticket.user.lastName,
          email: ticket.user.email,
        },
      }
    : null

  const hasDescriptionInThread = descriptionMessage
    ? visibleMessages.some(
        (message) =>
          message.author.id === ticket.user.id &&
          message.content.trim() === descriptionText
      )
    : false

  const conversationMessages = descriptionMessage
    ? hasDescriptionInThread
      ? visibleMessages
      : [descriptionMessage, ...visibleMessages]
    : visibleMessages

  const messageCount = conversationMessages.length

  return (
    <Shell>
      <div className="space-y-6">
        <TicketDetailHeader ticket={ticket} />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,_70%)_minmax(0,_30%)] lg:items-start lg:gap-8">
          <aside className="order-1 w-full lg:order-2">
            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70">
                    Ticket details
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Quick reference for this request.
                  </p>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-1">
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    Case number
                  </p>
                  <p className="mt-1 text-base font-semibold text-foreground">
                    {caseNumber}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    Status
                  </p>
                  <div className="mt-2">
                    <TicketStatusBadge status={ticket.status} />
                  </div>
                </div>
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    Severity
                  </p>
                  <div className="mt-2">
                    <TicketPriorityBadge priority={ticket.priority} />
                  </div>
                </div>
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    Opened by
                  </p>
                  <p className="mt-1 text-base font-medium text-foreground">
                    {openedBy}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ticket.user.email}
                  </p>
                </div>
              </CardContent>
            </Card>
          </aside>

          <section className="order-2 w-full lg:order-1">
            <Card className="border border-border/60 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border/50 bg-muted/20 px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <MessageCircle className="size-4" />
                  Conversation
                </div>
                <span className="text-xs text-muted-foreground">
                  {messageCount} message{messageCount === 1 ? "" : "s"}
                </span>
              </CardHeader>
              <CardContent className="space-y-6 px-4 py-5 sm:px-6 sm:py-6">
                <TicketMessageThread
                  messages={conversationMessages}
                  currentUserId={session.user.id}
                />
                <Separator className="border-dashed" />
                <TicketReplyForm ticketId={ticket.id} disabled={isClosed} />
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </Shell>
  )
}
