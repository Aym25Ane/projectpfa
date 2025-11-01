import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { MessageCircle } from "lucide-react"

import type { CommonDictionary, WarehouseDashboardDictionary } from "@/types"
import type { TicketDetail } from "./types"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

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

type SupportTicketsSharedDictionary =
  CommonDictionary["supportTickets"]["shared"]

const STATUS_LABELS_FALLBACK: Record<string, string> = {
  ALL: "All",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING_FOR_USER: "Waiting for you",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
}

const PRIORITY_LABELS_FALLBACK: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
}

const DETAIL_FALLBACK = {
  meta: "Last updated {relative} · Opened {date}",
  sidebar: {
    title: "Ticket details",
    description: "Key information at a glance.",
    caseNumber: "Case number",
    status: "Status",
    priority: "Severity",
    openedBy: "Opened by",
  },
  conversation: {
    title: "Conversation",
  },
}

const formatMessageCount = (
  count: number,
  sharedDictionary?: SupportTicketsSharedDictionary
) => {
  const template =
    count === 1
      ? (sharedDictionary?.messageCount?.singular ?? "{count} message")
      : (sharedDictionary?.messageCount?.plural ?? "{count} messages")

  return template.replace("{count}", count.toString())
}

interface WarehouseTicketDetailPageProps {
  params: Promise<{
    ticketId: string
    lang: string
  }>
}

export default async function WarehouseTicketDetailPage({
  params,
}: WarehouseTicketDetailPageProps) {
  const { ticketId, lang } = await params
  const locale = resolveLocaleParam(lang)

  const dictionary = await getDictionary(locale)
  const warehouseDictionary =
    (dictionary.warehouseDashboard as
      | WarehouseDashboardDictionary
      | undefined) ?? undefined
  const supportDictionary = warehouseDictionary?.supportTickets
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
        <TicketDetailHeader
          ticket={ticket}
          dictionary={{
            meta:
              detailDictionary?.meta ??
              `${sharedSupportDictionary?.lastUpdate ?? DETAIL_FALLBACK.meta.split(" · ")[0]} · ${
                sharedSupportDictionary?.created ??
                DETAIL_FALLBACK.meta.split(" · ")[1]
              }`,
          }}
          locale={locale}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,_70%)_minmax(0,_30%)] lg:items-start lg:gap-8">
          <aside className="order-1 w-full lg:order-2">
            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70">
                    {detailDictionary?.sidebar?.title ??
                      DETAIL_FALLBACK.sidebar.title}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {detailDictionary?.sidebar?.description ??
                      DETAIL_FALLBACK.sidebar.description}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-1">
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    {detailDictionary?.sidebar?.caseNumber ??
                      DETAIL_FALLBACK.sidebar.caseNumber}
                  </p>
                  <p className="mt-1 text-base font-semibold text-foreground">
                    {caseNumber}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    {detailDictionary?.sidebar?.status ??
                      DETAIL_FALLBACK.sidebar.status}
                  </p>
                  <div className="mt-2">
                    <TicketStatusBadge
                      status={ticket.status}
                      labels={
                        supportDictionary?.statuses ?? STATUS_LABELS_FALLBACK
                      }
                    />
                  </div>
                </div>
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    {detailDictionary?.sidebar?.priority ??
                      DETAIL_FALLBACK.sidebar.priority}
                  </p>
                  <div className="mt-2">
                    <TicketPriorityBadge
                      priority={ticket.priority}
                      labels={
                        supportDictionary?.priorities ??
                        PRIORITY_LABELS_FALLBACK
                      }
                    />
                  </div>
                </div>
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                    {detailDictionary?.sidebar?.openedBy ??
                      DETAIL_FALLBACK.sidebar.openedBy}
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
                  {detailDictionary?.conversation?.title ??
                    DETAIL_FALLBACK.conversation.title}
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatMessageCount(messageCount, sharedSupportDictionary)}
                </span>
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
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </Shell>
  )
}
