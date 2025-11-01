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
  AdminDashboardDictionary,
  CommonDictionary,
  LocaleType,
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

type SupportTicketsSharedDictionary =
  CommonDictionary["supportTickets"]["shared"]

const STATUS_LABELS_FALLBACK: Record<string, string> = {
  ALL: "All",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING_FOR_USER: "Waiting for customer",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
}

const PRIORITY_LABELS_FALLBACK: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
}

const CATEGORY_LABELS_FALLBACK: Record<string, string> = {
  TECHNICAL: "Technical Support",
  BILLING: "Billing & Payment",
  GENERAL: "General Support",
  FEATURE_REQUEST: "Feature Request",
  BUG_REPORT: "Bug Report",
  ACCOUNT_ISSUE: "Account Issue",
}

const DETAIL_FALLBACK = {
  meta: "Last updated {relative} · Opened {date}",
  back: "Back to queue",
  controls: {
    title: "Ticket controls",
    description: "Update the status and urgency before replying.",
    statusSelector: {
      label: "Status",
      placeholder: "Select status",
      success: "Status updated",
      error: "Failed to update status",
    },
    prioritySelector: {
      label: "Priority",
      placeholder: "Select priority",
      success: "Priority updated",
      error: "Failed to update priority",
    },
    closeButton: {
      label: "Close ticket",
      success: "Ticket closed",
      error: "Failed to close ticket",
    },
  },
  summary: {
    caseDetails: {
      title: "Case details",
      description: "Key information at a glance.",
      caseNumber: "Case number",
      status: "Status",
      priority: "Priority",
      category: "Category",
    },
    requester: {
      title: "Requester",
      created: "Created {date}",
    },
    assignment: {
      title: "Assignment",
      unassigned: "No team member assigned yet.",
      note: "Assignment updates will arrive in a future release.",
    },
  },
  conversation: {
    title: "Conversation",
    closedHint:
      "This ticket is closed. Reopen from the status dropdown to send a new reply.",
  },
} as const

const META_PARTS = DETAIL_FALLBACK.meta.split(" · ")

const formatTemplate = (
  template: string | undefined,
  values: Record<string, string>
) => {
  if (!template) return undefined

  return Object.entries(values).reduce((accumulator, [key, value]) => {
    return accumulator.replace(new RegExp(`\\{${key}\\}`, "g"), value)
  }, template)
}

const formatMessageCount = (
  count: number,
  sharedDictionary?: SupportTicketsSharedDictionary
) => {
  const template =
    count === 1
      ? sharedDictionary?.messageCount?.singular ?? "{count} message"
      : sharedDictionary?.messageCount?.plural ?? "{count} messages"

  return template.replace("{count}", count.toString())
}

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
  const adminDictionary =
    (dictionary.adminDashboard as AdminDashboardDictionary | undefined) ??
    undefined
  const supportDictionary = adminDictionary?.supportTickets
  const adminDetailDictionary = supportDictionary?.detail
  const sharedSupportDictionary =
    (dictionary.supportTickets as CommonDictionary["supportTickets"] | undefined)?.shared
  const sharedDetailDictionary =
    (dictionary.supportTickets as CommonDictionary["supportTickets"] | undefined)?.detail
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/auth/sign-in")
  }

  const ticket = (await getTicketById(ticketId)) as TicketDetail | null

  if (!ticket) {
    notFound()
  }

  const statusLabels = {
    ...STATUS_LABELS_FALLBACK,
    ...(supportDictionary?.statuses ?? {}),
  }
  const priorityLabels = {
    ...PRIORITY_LABELS_FALLBACK,
    ...(supportDictionary?.priorities ?? {}),
  }
  const categoryLabels = {
    ...CATEGORY_LABELS_FALLBACK,
    ...(supportDictionary?.categories ?? {}),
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

  const metaTemplate =
    sharedDetailDictionary?.meta ??
    `${sharedSupportDictionary?.lastUpdate ?? META_PARTS[0]} · ${
      sharedSupportDictionary?.created ?? META_PARTS[1]
    }`

  const sidebarShared = sharedDetailDictionary?.sidebar

  const controlsTitle =
    adminDetailDictionary?.controls?.title ?? DETAIL_FALLBACK.controls.title
  const controlsDescription =
    adminDetailDictionary?.controls?.description ??
    DETAIL_FALLBACK.controls.description

  const statusSelectorDictionary = {
    label:
      adminDetailDictionary?.controls?.statusSelector?.label ??
      DETAIL_FALLBACK.controls.statusSelector.label,
    placeholder:
      adminDetailDictionary?.controls?.statusSelector?.placeholder ??
      DETAIL_FALLBACK.controls.statusSelector.placeholder,
    success:
      adminDetailDictionary?.controls?.statusSelector?.success ??
      DETAIL_FALLBACK.controls.statusSelector.success,
    error:
      adminDetailDictionary?.controls?.statusSelector?.error ??
      DETAIL_FALLBACK.controls.statusSelector.error,
    options:
      adminDetailDictionary?.controls?.statusSelector?.options ?? statusLabels,
  }

  const prioritySelectorDictionary = {
    label:
      adminDetailDictionary?.controls?.prioritySelector?.label ??
      DETAIL_FALLBACK.controls.prioritySelector.label,
    placeholder:
      adminDetailDictionary?.controls?.prioritySelector?.placeholder ??
      DETAIL_FALLBACK.controls.prioritySelector.placeholder,
    success:
      adminDetailDictionary?.controls?.prioritySelector?.success ??
      DETAIL_FALLBACK.controls.prioritySelector.success,
    error:
      adminDetailDictionary?.controls?.prioritySelector?.error ??
      DETAIL_FALLBACK.controls.prioritySelector.error,
    options:
      adminDetailDictionary?.controls?.prioritySelector?.options ??
      priorityLabels,
  }

  const closeButtonDictionary =
    adminDetailDictionary?.controls?.closeButton ??
    DETAIL_FALLBACK.controls.closeButton

  const caseDetailsTitle =
    adminDetailDictionary?.summary?.caseDetails?.title ??
    sidebarShared?.title ??
    DETAIL_FALLBACK.summary.caseDetails.title
  const caseDetailsDescription =
    adminDetailDictionary?.summary?.caseDetails?.description ??
    sidebarShared?.description ??
    DETAIL_FALLBACK.summary.caseDetails.description
  const caseNumberLabel =
    adminDetailDictionary?.summary?.caseDetails?.caseNumber ??
    sidebarShared?.caseNumber ??
    DETAIL_FALLBACK.summary.caseDetails.caseNumber

  const requesterTitle =
    adminDetailDictionary?.summary?.requester?.title ??
    DETAIL_FALLBACK.summary.requester.title
  const requesterCreatedLabel =
    formatTemplate(adminDetailDictionary?.summary?.requester?.created, {
      date: formatDate(ticket.createdAt, undefined, locale as LocaleType),
    }) ??
    formatTemplate(DETAIL_FALLBACK.summary.requester.created, {
      date: formatDate(ticket.createdAt, undefined, locale as LocaleType),
    })

  const assignmentTitle =
    adminDetailDictionary?.summary?.assignment?.title ??
    DETAIL_FALLBACK.summary.assignment.title
  const assignmentUnassigned =
    adminDetailDictionary?.summary?.assignment?.unassigned ??
    DETAIL_FALLBACK.summary.assignment.unassigned
  const assignmentNote =
    adminDetailDictionary?.summary?.assignment?.note ??
    DETAIL_FALLBACK.summary.assignment.note

  const conversationTitle =
    adminDetailDictionary?.conversation?.title ??
    DETAIL_FALLBACK.conversation.title
  const closedHint =
    adminDetailDictionary?.conversation?.closedHint ??
    sharedSupportDictionary?.replyForm?.closedPlaceholder ??
    DETAIL_FALLBACK.conversation.closedHint

  const backLabel = adminDetailDictionary?.back ?? DETAIL_FALLBACK.back
  const messageCountLabel = formatMessageCount(
    messageCount,
    sharedSupportDictionary
  )
  const statusChipLabel = statusLabels[ticket.status] ?? ticket.status

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3">
            <Button variant="ghost" size="sm" asChild className="w-fit">
              <Link href={`/${lang}/dashboards/admin/support/tickets`}>
                <ArrowLeft className="mr-2 size-4" />
                {backLabel}
              </Link>
            </Button>
            <TicketDetailHeader
              ticket={ticket}
              showDescription
              className="space-y-3"
              dictionary={{ meta: metaTemplate }}
              locale={locale}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground/70">
              <span className="font-semibold text-foreground">
                {caseNumber}
              </span>
              <TicketStatusBadge
                status={ticket.status}
                labels={statusLabels}
              />
              <TicketPriorityBadge
                priority={ticket.priority}
                labels={priorityLabels}
              />
              <TicketCategoryBadge
                category={ticket.category}
                labels={categoryLabels}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 self-start">
            <CloseTicketButton
              ticketId={ticket.id}
              dictionary={closeButtonDictionary}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,_70%)_minmax(0,_30%)] lg:items-start lg:gap-8">
          <aside className="order-1 w-full space-y-6 lg:order-2">
            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="space-y-1">
                  <CardTitle className="text-base font-semibold tracking-tight">
                    {controlsTitle}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {controlsDescription}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 px-4 py-5 sm:px-6">
                <TicketStatusSelector
                  ticketId={ticket.id}
                  currentStatus={ticket.status}
                  dictionary={statusSelectorDictionary}
                />
                <Separator className="border-dashed" />
                <TicketPrioritySelector
                  ticketId={ticket.id}
                  currentPriority={ticket.priority}
                  dictionary={prioritySelectorDictionary}
                />
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  <Bookmark className="size-4" />
                  {caseDetailsTitle}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-4 py-5 sm:px-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70">
                    {caseNumberLabel}
                  </p>
                  <p className="text-base font-semibold text-foreground">
                    {caseNumber}
                  </p>
                </div>
                <div className="grid gap-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                    <ShieldAlert className="size-3.5" />
                    {statusChipLabel}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <TicketCategoryBadge
                      category={ticket.category}
                      labels={categoryLabels}
                    />
                    <TicketPriorityBadge
                      priority={ticket.priority}
                      labels={priorityLabels}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground/80">
                  {caseDetailsDescription}
                </p>
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-muted/30 shadow-sm">
              <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  <User className="size-4" />
                  {requesterTitle}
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
                  {requesterCreatedLabel}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-dashed border-border/50 bg-muted/10 shadow-sm">
              <CardHeader className="px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                  <Users className="size-4" />
                  {assignmentTitle}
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
                  <p>{assignmentUnassigned}</p>
                )}
                <p className="text-xs text-muted-foreground/70">
                  {assignmentNote}
                </p>
              </CardContent>
            </Card>
          </aside>

          <section className="order-2 w-full lg:order-1">
            <Card className="border border-border/60 shadow-sm">
              <CardHeader className="flex flex-col gap-4 border-b border-border/50 bg-muted/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <MessageCircle className="size-4" />
                  {conversationTitle}
                </div>
                <Badge className="w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {messageCountLabel}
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
                    {closedHint}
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
