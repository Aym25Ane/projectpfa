import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import {
  Archive,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  LifeBuoy,
  Loader2,
  MessageCircle,
  MessageSquare,
  Sparkles,
  Users,
} from "lucide-react"

import type { TicketWithRelations } from "@/components/dashboards/tickets"
import type {
  AdminDashboardDictionary,
  CommonDictionary,
  LocaleType,
} from "@/types"

import { formatDate, formatRelativeTime } from "@/lib/format"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  CloseTicketButton,
  TicketCategoryBadge,
  TicketFilters,
  TicketPaginationControls,
  TicketPriorityBadge,
  TicketStatusBadge,
  getTicketStatusCounts,
  getTickets,
} from "@/components/dashboards/tickets"
import { TICKET_STATUS_OPTIONS } from "@/components/dashboards/tickets/_lib/constants"
import { getTicketsSchema } from "@/components/dashboards/tickets/_lib/validations"
import { Shell } from "@/components/shell"

type AdminSupportTicketsDictionary = AdminDashboardDictionary["supportTickets"]

type SupportTicketsSharedDictionary =
  CommonDictionary["supportTickets"]["shared"]

interface AdminTicketsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const STATUS_OVERVIEW_CONFIG = [
  {
    key: "total" as const,
    icon: Sparkles,
    accent:
      "from-primary/10 via-primary/5 to-transparent text-primary dark:text-primary-100",
  },
  {
    key: "OPEN" as const,
    icon: LifeBuoy,
    accent:
      "from-sky-500/10 via-sky-500/0 to-transparent text-sky-600 dark:text-sky-300",
  },
  {
    key: "IN_PROGRESS" as const,
    icon: Loader2,
    accent:
      "from-blue-500/10 via-blue-500/0 to-transparent text-blue-600 dark:text-blue-300",
  },
  {
    key: "WAITING_FOR_USER" as const,
    icon: Clock3,
    accent:
      "from-amber-500/10 via-amber-500/0 to-transparent text-amber-600 dark:text-amber-300",
  },
  {
    key: "RESOLVED" as const,
    icon: CheckCircle2,
    accent:
      "from-emerald-500/10 via-emerald-500/0 to-transparent text-emerald-600 dark:text-emerald-300",
  },
  {
    key: "CLOSED" as const,
    icon: Archive,
    accent:
      "from-slate-500/10 via-slate-500/0 to-transparent text-slate-600 dark:text-slate-300",
  },
] as const

type StatusOverviewKey = (typeof STATUS_OVERVIEW_CONFIG)[number]["key"]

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

const LIST_FALLBACK = {
  title: "Support queue",
  description:
    "Monitor every vendor request, reply quickly, and keep the backlog tidy.",
  manageUsers: "Manage users",
  filters: {
    searchPlaceholder: "Search tickets or sellers",
  },
  statusOverview: {
    total: {
      label: "All tickets",
      description: "Across every vendor and team",
    },
    OPEN: {
      label: "Open",
      description: "Waiting for a first reply",
    },
    IN_PROGRESS: {
      label: "In progress",
      description: "Assigned and being handled",
    },
    WAITING_FOR_USER: {
      label: "Waiting for customer",
      description: "Need an update from the requester",
    },
    RESOLVED: {
      label: "Resolved",
      description: "Ready to archive",
    },
    CLOSED: {
      label: "Closed",
      description: "Archived conversations",
    },
  } satisfies Record<StatusOverviewKey, { label: string; description: string }>,
  empty: {
    title: "No tickets just yet",
    description:
      "Every support request from sellers will appear here as soon as it lands.",
    cta: "Jump to analytics",
  },
  ticketCard: {
    created: "Created {date}",
    requester: "Requester {name}",
    lastUpdate: "Last update {relative}",
    viewDetails: "View details",
  },
}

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
      ? (sharedDictionary?.messageCount?.singular ?? "{count} message")
      : (sharedDictionary?.messageCount?.plural ?? "{count} messages")

  return template.replace("{count}", count.toString())
}

export default async function AdminTicketsPage({
  params,
  searchParams,
}: AdminTicketsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const session = await auth()

  if (!session?.user) {
    redirect("/auth/sign-in")
  }

  const dictionary = await getDictionary(locale)
  const adminDictionary =
    (dictionary.adminDashboard as AdminDashboardDictionary | undefined) ??
    undefined
  const supportDictionary = adminDictionary?.supportTickets
  const sharedSupportDictionary = (
    dictionary.supportTickets as CommonDictionary["supportTickets"] | undefined
  )?.shared

  const rawSearchParams = await searchParams
  const defaultedSearchParams = {
    ...rawSearchParams,
    per_page: rawSearchParams.per_page ?? "20",
  }
  const parsedParams = getTicketsSchema.parse(defaultedSearchParams)

  const selectedStatus = Array.isArray(parsedParams.status)
    ? parsedParams.status[0]
    : parsedParams.status

  const ticketParams = {
    ...parsedParams,
    status: selectedStatus ?? undefined,
  }

  const [ticketsResult, statusCounts] = await Promise.all([
    getTickets(ticketParams, undefined, true),
    getTicketStatusCounts(undefined, true),
  ])

  const { data: tickets, pageCount } = ticketsResult

  const aggregatedStatusTotal = Object.values(statusCounts).reduce(
    (sum, count) => sum + count,
    0
  )
  const fallbackTotal =
    pageCount > 0 ? (pageCount - 1) * parsedParams.per_page + tickets.length : 0
  const totalTickets = aggregatedStatusTotal || fallbackTotal

  const statusLabels: Record<string, string> = {
    ...STATUS_LABELS_FALLBACK,
    ...(supportDictionary?.statuses ?? {}),
  }
  const priorityLabels: Record<string, string> = {
    ...PRIORITY_LABELS_FALLBACK,
    ...(supportDictionary?.priorities ?? {}),
  }
  const categoryLabels: Record<string, string> = {
    ...CATEGORY_LABELS_FALLBACK,
    ...(supportDictionary?.categories ?? {}),
  }

  const statusOverview = STATUS_OVERVIEW_CONFIG.map((config) => {
    const count =
      config.key === "total"
        ? totalTickets
        : (statusCounts[config.key.toLowerCase()] ?? 0)
    const dictionaryEntry =
      supportDictionary?.list?.statusOverview?.[config.key] ??
      LIST_FALLBACK.statusOverview[config.key]

    return {
      ...config,
      count,
      label: dictionaryEntry.label,
      description: dictionaryEntry.description,
    }
  })

  const statusConfig = TICKET_STATUS_OPTIONS.map((option) => ({
    ...option,
    label: statusLabels[option.value] ?? option.label,
  }))

  const currentPage = parsedParams.page
  const showingFrom =
    totalTickets === 0 ? 0 : (currentPage - 1) * parsedParams.per_page + 1
  const showingTo = totalTickets === 0 ? 0 : showingFrom + tickets.length - 1

  const searchPlaceholder =
    supportDictionary?.list?.filters?.searchPlaceholder ??
    LIST_FALLBACK.filters.searchPlaceholder

  const pageTitle = supportDictionary?.list?.title ?? LIST_FALLBACK.title
  const pageDescription =
    supportDictionary?.list?.description ?? LIST_FALLBACK.description
  const manageUsersLabel =
    supportDictionary?.list?.manageUsers ?? LIST_FALLBACK.manageUsers

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">
              {pageTitle}
            </h1>
            <p className="text-sm text-muted-foreground">{pageDescription}</p>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="w-full gap-2 md:w-auto"
            asChild
          >
            <Link href={`/${lang}/dashboards/admin/users`}>
              <Users className="size-4" />
              {manageUsersLabel}
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {statusOverview.map((status) => {
            const Icon = status.icon
            return (
              <Card
                key={status.key}
                className="border border-border/60 shadow-sm transition hover:border-primary/40 hover:shadow-lg/30"
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground/80">
                        {status.label}
                      </p>
                      <h3 className="text-2xl font-semibold tracking-tight">
                        {status.count}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {status.description}
                      </p>
                    </div>
                    <span
                      className={`flex size-11 items-center justify-center rounded-full bg-gradient-to-br ${status.accent}`}
                    >
                      <Icon className="size-5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="space-y-6">
          <TicketFilters
            statusCounts={statusCounts}
            selectedStatus={selectedStatus}
            searchQuery={parsedParams.search}
            totalCount={totalTickets}
            statusConfig={statusConfig}
            searchPlaceholder={searchPlaceholder}
          />

          <TicketList
            tickets={tickets}
            lang={lang}
            locale={locale}
            dictionary={supportDictionary}
            sharedDictionary={sharedSupportDictionary}
            statusLabels={statusLabels}
            priorityLabels={priorityLabels}
            categoryLabels={categoryLabels}
          />

          <TicketPaginationControls
            pageCount={pageCount}
            currentPage={currentPage}
            totalCount={totalTickets}
            showingRange={{ from: showingFrom, to: showingTo }}
            dictionary={sharedSupportDictionary?.pagination}
          />
        </div>
      </div>
    </Shell>
  )
}

function TicketList({
  tickets,
  lang,
  locale,
  dictionary,
  sharedDictionary,
  statusLabels,
  priorityLabels,
  categoryLabels,
}: {
  tickets: TicketWithRelations[]
  lang: string
  locale: LocaleType
  dictionary?: AdminSupportTicketsDictionary
  sharedDictionary?: SupportTicketsSharedDictionary
  statusLabels: Record<string, string>
  priorityLabels: Record<string, string>
  categoryLabels: Record<string, string>
}) {
  if (tickets.length === 0) {
    const emptyState = dictionary?.list?.empty

    return (
      <div className="flex flex-col items-center justify-center gap-5 rounded-xl border border-dashed border-muted-foreground/30 bg-muted/20 px-6 py-12 text-center">
        <MessageSquare className="size-10 text-muted-foreground" />
        <div className="space-y-2">
          <h3 className="text-xl font-semibold">
            {emptyState?.title ?? LIST_FALLBACK.empty.title}
          </h3>
          <p className="text-sm text-muted-foreground">
            {emptyState?.description ?? LIST_FALLBACK.empty.description}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/${lang}/dashboards/admin/analytics`}>
            <Sparkles className="size-4" />
            {emptyState?.cta ?? LIST_FALLBACK.empty.cta}
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {tickets.map((ticket) => (
        <TicketCard
          key={ticket.id}
          ticket={ticket}
          lang={lang}
          locale={locale}
          dictionary={dictionary}
          sharedDictionary={sharedDictionary}
          statusLabels={statusLabels}
          priorityLabels={priorityLabels}
          categoryLabels={categoryLabels}
        />
      ))}
    </div>
  )
}

function TicketCard({
  ticket,
  lang,
  locale,
  dictionary,
  sharedDictionary,
  statusLabels,
  priorityLabels,
  categoryLabels,
}: {
  ticket: TicketWithRelations
  lang: string
  locale: LocaleType
  dictionary?: AdminSupportTicketsDictionary
  sharedDictionary?: SupportTicketsSharedDictionary
  statusLabels: Record<string, string>
  priorityLabels: Record<string, string>
  categoryLabels: Record<string, string>
}) {
  const latestMessage = ticket.messages?.[0]
  const assignedLabel = ticket.assignedTo
    ? `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName}`
    : (sharedDictionary?.awaitingAssignment ?? "Awaiting assignment")
  const requesterName = `${ticket.user.firstName} ${ticket.user.lastName}`
  const detailHref = `/${lang}/dashboards/admin/support/tickets/${ticket.id}`

  const createdDate = formatDate(ticket.createdAt, undefined, locale)
  const createdLabel =
    formatTemplate(dictionary?.list?.ticketCard?.created, {
      date: createdDate,
    }) ??
    formatTemplate(sharedDictionary?.created, { date: createdDate }) ??
    formatTemplate(LIST_FALLBACK.ticketCard.created, { date: createdDate })

  const requesterLabel =
    formatTemplate(dictionary?.list?.ticketCard?.requester, {
      name: requesterName,
    }) ??
    formatTemplate(LIST_FALLBACK.ticketCard.requester, {
      name: requesterName,
    }) ??
    requesterName

  const lastUpdateLabel =
    formatTemplate(dictionary?.list?.ticketCard?.lastUpdate, {
      relative: formatRelativeTime(ticket.updatedAt, locale),
    }) ??
    formatTemplate(sharedDictionary?.lastUpdate, {
      relative: formatRelativeTime(ticket.updatedAt, locale),
    }) ??
    formatTemplate(LIST_FALLBACK.ticketCard.lastUpdate, {
      relative: formatRelativeTime(ticket.updatedAt, locale),
    })

  const messageCountLabel = formatMessageCount(
    ticket._count.messages,
    sharedDictionary
  )

  const latestReplyLabel = sharedDictionary?.latestReply ?? "Latest reply"
  const viewDetailsLabel =
    dictionary?.list?.ticketCard?.viewDetails ??
    LIST_FALLBACK.ticketCard.viewDetails

  return (
    <Card className="overflow-hidden border border-border/60 shadow-sm transition hover:border-primary/40 hover:shadow-lg/40">
      <CardContent className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
              <span className="font-semibold text-foreground">
                #{ticket.id.slice(-6).toUpperCase()}
              </span>
              <span className="hidden text-muted-foreground/70 sm:inline">
                •
              </span>
              <span>{createdLabel}</span>
              <span className="hidden text-muted-foreground/70 sm:inline">
                •
              </span>
              <span>{requesterLabel}</span>
            </div>
            <h3 className="text-lg font-semibold leading-tight text-foreground sm:text-xl">
              {ticket.title}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
              {ticket.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <TicketCategoryBadge
                category={ticket.category}
                labels={categoryLabels}
              />
              <TicketPriorityBadge
                priority={ticket.priority}
                labels={priorityLabels}
              />
              <Badge
                variant="outline"
                className="border-dashed bg-muted/40 text-muted-foreground"
              >
                {messageCountLabel}
              </Badge>
              <Badge
                variant="outline"
                className="border-muted/60 bg-muted/30 text-muted-foreground"
              >
                {assignedLabel}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col items-end gap-3 text-right">
            <TicketStatusBadge
              status={ticket.status}
              labels={statusLabels}
              className="min-w-[120px] justify-center"
            />
            <p className="text-xs text-muted-foreground">{lastUpdateLabel}</p>
            <div className="flex items-center gap-2">
              <CloseTicketButton
                ticketId={ticket.id}
                dictionary={dictionary?.detail?.controls?.closeButton}
              />
              <Button variant="outline" size="sm" className="gap-2" asChild>
                <Link href={detailHref}>
                  {viewDetailsLabel}
                  <ArrowUpRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </CardContent>

      {latestMessage ? (
        <div className="border-t border-dashed bg-muted/30 px-6 py-4 text-sm text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground/80">
            <MessageCircle className="size-4" />
            {latestReplyLabel}
            <span className="hidden text-muted-foreground/50 sm:inline">•</span>
            <span>{formatRelativeTime(latestMessage.createdAt, locale)}</span>
            <span className="hidden text-muted-foreground/50 sm:inline">•</span>
            <span>
              {latestMessage.author.firstName} {latestMessage.author.lastName}
            </span>
          </div>
          <p className="mt-2 line-clamp-2 leading-relaxed text-muted-foreground">
            {latestMessage.content}
          </p>
        </div>
      ) : null}
    </Card>
  )
}
