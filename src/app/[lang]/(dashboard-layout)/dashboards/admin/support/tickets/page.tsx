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

import { formatDate, formatRelativeTime } from "@/lib/format"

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

interface AdminTicketsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const STATUS_OVERVIEW_META = [
  {
    key: "total" as const,
    label: "All tickets",
    description: "Across every vendor and team",
    icon: Sparkles,
    accent:
      "from-primary/10 via-primary/5 to-transparent text-primary dark:text-primary-100",
  },
  {
    key: "OPEN" as const,
    label: "Open",
    description: "Waiting for a first reply",
    icon: LifeBuoy,
    accent:
      "from-sky-500/10 via-sky-500/0 to-transparent text-sky-600 dark:text-sky-300",
  },
  {
    key: "IN_PROGRESS" as const,
    label: "In progress",
    description: "Assigned and being handled",
    icon: Loader2,
    accent:
      "from-blue-500/10 via-blue-500/0 to-transparent text-blue-600 dark:text-blue-300",
  },
  {
    key: "WAITING_FOR_USER" as const,
    label: "Waiting for customer",
    description: "Need an update from the requester",
    icon: Clock3,
    accent:
      "from-amber-500/10 via-amber-500/0 to-transparent text-amber-600 dark:text-amber-300",
  },
  {
    key: "RESOLVED" as const,
    label: "Resolved",
    description: "Ready to archive",
    icon: CheckCircle2,
    accent:
      "from-emerald-500/10 via-emerald-500/0 to-transparent text-emerald-600 dark:text-emerald-300",
  },
  {
    key: "CLOSED" as const,
    label: "Closed",
    description: "Archived conversations",
    icon: Archive,
    accent:
      "from-slate-500/10 via-slate-500/0 to-transparent text-slate-600 dark:text-slate-300",
  },
] as const

const ADMIN_STATUS_FILTERS = TICKET_STATUS_OPTIONS.map((option) =>
  option.value === "WAITING_FOR_USER"
    ? { ...option, label: "Waiting for customer" }
    : option
)

export default async function AdminTicketsPage({
  params,
  searchParams,
}: AdminTicketsPageProps) {
  const { lang } = await params
  const session = await auth()

  if (!session?.user) {
    redirect("/auth/sign-in")
  }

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

  const statusOverview = STATUS_OVERVIEW_META.map((meta) => {
    const count =
      meta.key === "total"
        ? totalTickets
        : (statusCounts[meta.key.toLowerCase()] ?? 0)

    return {
      ...meta,
      count,
    }
  })

  const currentPage = parsedParams.page
  const showingFrom =
    totalTickets === 0 ? 0 : (currentPage - 1) * parsedParams.per_page + 1
  const showingTo = totalTickets === 0 ? 0 : showingFrom + tickets.length - 1

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">
              Support queue
            </h1>
            <p className="text-sm text-muted-foreground">
              Monitor every vendor request, reply quickly, and keep the backlog
              tidy.
            </p>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="w-full gap-2 md:w-auto"
            asChild
          >
            <Link href={`/${lang}/dashboards/admin/users`}>
              <Users className="size-4" />
              Manage users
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
            statusConfig={ADMIN_STATUS_FILTERS}
            searchPlaceholder="Search tickets or sellers"
          />

          <TicketList tickets={tickets} lang={lang} />

          <TicketPaginationControls
            pageCount={pageCount}
            currentPage={currentPage}
            totalCount={totalTickets}
            showingRange={{ from: showingFrom, to: showingTo }}
          />
        </div>
      </div>
    </Shell>
  )
}

function TicketList({
  tickets,
  lang,
}: {
  tickets: TicketWithRelations[]
  lang: string
}) {
  if (tickets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-5 rounded-xl border border-dashed border-muted-foreground/30 bg-muted/20 px-6 py-12 text-center">
        <MessageSquare className="size-10 text-muted-foreground" />
        <div className="space-y-2">
          <h3 className="text-xl font-semibold">No tickets just yet</h3>
          <p className="text-sm text-muted-foreground">
            Every support request from sellers will appear here as soon as it
            lands.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/${lang}/dashboards/admin/analytics`}>
            <Sparkles className="size-4" />
            Jump to analytics
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {tickets.map((ticket) => (
        <TicketCard key={ticket.id} ticket={ticket} lang={lang} />
      ))}
    </div>
  )
}

function TicketCard({
  ticket,
  lang,
}: {
  ticket: TicketWithRelations
  lang: string
}) {
  const latestMessage = ticket.messages?.[0]
  const assignedTo = ticket.assignedTo
    ? `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName}`
    : "Awaiting assignment"
  const requesterName = `${ticket.user.firstName} ${ticket.user.lastName}`
  const detailHref = `/${lang}/dashboards/admin/support/tickets/${ticket.id}`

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
              <span>Created {formatDate(ticket.createdAt)}</span>
              <span className="hidden text-muted-foreground/70 sm:inline">
                •
              </span>
              <span>Requester {requesterName}</span>
            </div>
            <h3 className="text-lg font-semibold leading-tight text-foreground sm:text-xl">
              {ticket.title}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
              {ticket.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <TicketCategoryBadge category={ticket.category} />
              <TicketPriorityBadge priority={ticket.priority} />
              <Badge
                variant="outline"
                className="border-dashed bg-muted/40 text-muted-foreground"
              >
                {ticket._count.messages} message
                {ticket._count.messages === 1 ? "" : "s"}
              </Badge>
              <Badge
                variant="outline"
                className="border-muted/60 bg-muted/30 text-muted-foreground"
              >
                {assignedTo}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col items-end gap-3 text-right">
            <TicketStatusBadge
              status={ticket.status}
              className="min-w-[120px] justify-center"
            />
            <p className="text-xs text-muted-foreground">
              Last update {formatRelativeTime(ticket.updatedAt)}
            </p>
            <div className="flex items-center gap-2">
              <CloseTicketButton ticketId={ticket.id} />
              <Button variant="outline" size="sm" className="gap-2" asChild>
                <Link href={detailHref}>
                  View details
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
            Latest reply
            <span className="hidden text-muted-foreground/50 sm:inline">•</span>
            <span>{formatRelativeTime(latestMessage.createdAt)}</span>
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
