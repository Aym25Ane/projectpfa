import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import {
  ArrowLeft,
  Bookmark,
  Mail,
  MessageCircle,
  ShieldAlert,
  User,
  Users,
} from "lucide-react"

import type { TicketDetail } from "@/components/dashboards/tickets"
import type {
  CommonDictionary,
  SellerDashboardDictionary,
} from "@/types"

import { formatDate } from "@/lib/format"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { TicketPrioritySelector } from "./_components/ticket-priority-selector"
import { TicketStatusSelector } from "./_components/ticket-status-selector"
import {
  CloseTicketButton,
  TicketCategoryBadge,
  TicketDetailHeader,
  TicketMessageThread,
  TicketPriorityBadge,
  TicketReplyForm,
  TicketStatusBadge,
  getTicketById,
} from "@/components/dashboards/tickets"
import { Shell } from "@/components/shell"

interface AdminTicketDetailPageProps {
  params: Promise<{
    ticketId: string
    lang: string
  }>
}

export default async function AdminTicketDetailPage({
  params,
}: AdminTicketDetailPageProps) {
  const { ticketId, lang } = await params
  const locale = resolveLocaleParam(lang)

  const dictionary = await getDictionary(locale)
  const sellerDictionary =
    (dictionary.sellerDashboard as SellerDashboardDictionary | undefined) ??
    undefined
  const supportDictionary = sellerDictionary?.supportTickets
  const sharedSupportDictionary = (
    dictionary.supportTickets as CommonDictionary["supportTickets"] | undefined
  )?.shared
  const detailDictionary = (
    dictionary.supportTickets as CommonDictionary["supportTickets"] | undefined
  )?.detail
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/auth/sign-in")
  }

  const ticket = (await getTicketById(ticketId)) as TicketDetail | null

  if (!ticket) {
    notFound()
  }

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
    ? ticket.messages.some(
        (message) =>
          message.author.id === ticket.user.id &&
          message.content.trim() === descriptionText
      )
    : false

  const conversationMessages = descriptionMessage
    ? hasDescriptionInThread
      ? ticket.messages
      : [descriptionMessage, ...ticket.messages]
    : ticket.messages

  const messageCount = conversationMessages.length
  const isClosed = ticket.status === "CLOSED"
  const caseNumber = `#${ticket.id.slice(-6).toUpperCase()}`
  const requesterName = `${ticket.user.firstName} ${ticket.user.lastName}`

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3">
            <Button variant="ghost" size="sm" asChild className="w-fit">
              <Link href={`/${lang}/dashboards/admin/support/tickets`}>
                <ArrowLeft className="mr-2 size-4" />
                {detailDictionary?.sidebar?.title ?? "Back to tickets"}
              </Link>
            </Button>
            <TicketDetailHeader
              ticket={ticket}
              showDescription
              className="space-y-3"
              dictionary={{ meta: detailDictionary?.meta }}
              locale={locale}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground/70">
              <span className="font-semibold text-foreground">
                {caseNumber}
              </span>
              <TicketStatusBadge
                status={ticket.status}
                labels={supportDictionary?.statuses}
              />
              <TicketPriorityBadge
                priority={ticket.priority}
                labels={supportDictionary?.priorities}
              />
              <TicketCategoryBadge
                category={ticket.category}
                labels={supportDictionary?.categories}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 self-start">
            <CloseTicketButton ticketId={ticket.id} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,_70%)_minmax(0,_30%)] lg:items-start lg:gap-8">
          <aside className="order-1 w-full space-y-6 lg:order-2">
            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="space-y-1">
                  <CardTitle className="text-base font-semibold tracking-tight">
                    {detailDictionary?.sidebar?.title ?? "Ticket controls"}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {detailDictionary?.sidebar?.description ??
                      "Update the status and urgency before replying."}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 px-4 py-5 sm:px-6">
                <TicketStatusSelector
                  ticketId={ticket.id}
                  currentStatus={ticket.status}
                />
                <Separator className="border-dashed" />
                <TicketPrioritySelector
                  ticketId={ticket.id}
                  currentPriority={ticket.priority}
                />
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  <Bookmark className="size-4" />
                  {detailDictionary?.sidebar?.title ?? "Case details"}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-4 py-5 sm:px-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70">
                    Case number
                  </p>
                  <p className="text-base font-semibold text-foreground">
                    {caseNumber}
                  </p>
                </div>
                <div className="grid gap-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                    <ShieldAlert className="size-3.5" />
                    {ticket.status.replaceAll("_", " ")}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <TicketCategoryBadge category={ticket.category} />
                    <TicketPriorityBadge priority={ticket.priority} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  <User className="size-4" />
                  Requester
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-4 py-5 sm:px-6 text-sm">
                <div>
                  <p className="text-base font-medium text-foreground">
                    {requesterName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ticket.user.email}
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs text-muted-foreground">
                  <Mail className="size-3.5" />
                  Created {formatDate(ticket.createdAt)}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-dashed border-border/50 bg-muted/10 shadow-sm">
              <CardHeader className="px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  <Users className="size-4" />
                  Assignment
                </div>
              </CardHeader>
              <CardContent className="space-y-3 px-4 py-5 sm:px-6 text-sm text-muted-foreground">
                {ticket.assignedTo ? (
                  <div>
                    <p className="font-medium text-foreground">
                      {ticket.assignedTo.firstName} {ticket.assignedTo.lastName}
                    </p>
                    <p className="text-xs">{ticket.assignedTo.email}</p>
                  </div>
                ) : (
                  <p>No team member assigned yet.</p>
                )}
                <p className="text-xs text-muted-foreground/70">
                  {detailDictionary?.sidebar?.description ??
                    "Assignment updates will arrive in a future release."}
                </p>
              </CardContent>
            </Card>
          </aside>

          <section className="order-2 w-full lg:order-1">
            <Card className="border border-border/60 shadow-sm">
              <CardHeader className="flex flex-col gap-4 border-b border-border/50 bg-muted/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <MessageCircle className="size-4" />
                  Conversation
                </div>
                <Badge className="w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {messageCount} message{messageCount === 1 ? "" : "s"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-6 px-4 py-5 sm:px-6 sm:py-6">
                <TicketMessageThread
                  messages={conversationMessages}
                  currentUserId={session.user.id}
                  dictionary={{
                    emptyState:
                      sharedSupportDictionary?.messageThread?.emptyState,
                    internalNote:
                      sharedSupportDictionary?.messageThread?.internalNote,
                  }}
                />
                <Separator className="border-dashed" />
                <TicketReplyForm
                  ticketId={ticket.id}
                  disabled={isClosed}
                  dictionary={sharedSupportDictionary?.replyForm}
                />
                {isClosed ? (
                  <p className="rounded-xl border border-border/50 bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                    {sharedSupportDictionary?.replyForm?.closedPlaceholder ??
                      "This ticket is closed. Reopen from the status dropdown to send a new reply."}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </Shell>
  )
}
