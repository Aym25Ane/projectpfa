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
} from "lucide-react"

import type { TicketWithRelations } from "@/components/dashboards/tickets"

import { formatDate, formatRelativeTime } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  CreateTicketDialog,
  TicketCategoryBadge,
  TicketFilters,
  TicketPaginationControls,
  TicketPriorityBadge,
  TicketStatusBadge,
  getTicketStatusCounts,
  getTickets,
} from "@/components/dashboards/tickets"
import { getTicketsSchema } from "@/components/dashboards/tickets/_lib/validations"
import { Shell } from "@/components/shell"

interface WarehouseTicketsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const STATUS_OVERVIEW_META = [
  {
    key: "total" as const,
    label: "All tickets",
    description: "Everything you've flagged with support",
    icon: Sparkles,
    accent:
      "from-primary/10 via-primary/5 to-transparent text-primary dark:text-primary-100",
  },
  {
    key: "OPEN" as const,
    label: "Open",
    description: "Awaiting a first reply",
    icon: LifeBuoy,
    accent:
      "from-sky-500/10 via-sky-500/0 to-transparent text-sky-600 dark:text-sky-300",
  },
  {
    key: "IN_PROGRESS" as const,
    label: "In progress",
    description: "Currently handled by support",
    icon: Loader2,
    accent:
      "from-blue-500/10 via-blue-500/0 to-transparent text-blue-600 dark:text-blue-300",
  },
  {
    key: "WAITING_FOR_USER" as const,
    label: "Waiting for you",
    description: "Support needs more details",
    icon: Clock3,
    accent:
      "from-amber-500/10 via-amber-500/0 to-transparent text-amber-600 dark:text-amber-300",
  },
  {
    key: "RESOLVED" as const,
    label: "Resolved",
    description: "Marked as solved",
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

export default async function WarehouseTicketsPage({
  params,
  searchParams,
}: WarehouseTicketsPageProps) {
  const { lang } = await params
  const session = await auth()

  if (!session?.user) {
    redirect("/auth/sign-in")
  }

  const rawSearchParams = await searchParams
  const defaultedSearchParams = {
    ...rawSearchParams,
    per_page: rawSearchParams.per_page ?? "12",
  }
  const parsedParams = getTicketsSchema.parse(defaultedSearchParams)

  const selectedStatus = Array.isArray(parsedParams.status)
    ? parsedParams.status[0]
    : parsedParams.status

  const ticketParams = {
    ...parsedParams,
    status: selectedStatus ?? undefined,
  }

  const [{ data: tickets, pageCount }, statusCounts] = await Promise.all([
    getTickets(ticketParams, session.user.id),
    getTicketStatusCounts(session.user.id),
  ])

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
              Support tickets
            </h1>
            <p className="text-sm text-muted-foreground">
              Keep your warehouse operations on track by following every
              conversation with support.
            </p>
          </div>
          <CreateTicketDialog>
            <Button size="lg" className="w-full gap-2 md:w-auto">
              <MessageSquare className="size-4" />
              Create ticket
            </Button>
          </CreateTicketDialog>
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
          <h3 className="text-xl font-semibold">No tickets yet</h3>
          <p className="text-sm text-muted-foreground">
            Need help with stock, POS, or deliveries? Open a ticket and
            we&apos;ll step in.
          </p>
        </div>
        <CreateTicketDialog>
          <Button className="gap-2">
            <Sparkles className="size-4" />
            Create your first ticket
          </Button>
        </CreateTicketDialog>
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
  const detailHref = `/${lang}/dashboards/warehouse/support/tickets/${ticket.id}`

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
            <Button variant="outline" size="sm" className="gap-2" asChild>
              <Link href={detailHref}>
                View details
                <ArrowUpRight className="size-4" />
              </Link>
            </Button>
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
