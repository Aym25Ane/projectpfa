import { Suspense } from "react"
import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { Shell } from "@/components/shell"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"

import { 
  TicketsTable,
  getTickets,
  getTicketStatusCounts,
  getTicketPriorityCounts 
} from "@/components/dashboards/tickets"
import { getAssignableUsers } from "@/components/dashboards/tickets/_lib/queries"
import { getTicketsSchema } from "@/components/dashboards/tickets/_lib/validations"

interface TicketsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SellerTicketsPage({ searchParams }: TicketsPageProps) {
  const session = await auth()
  
  if (!session?.user ) {
    redirect("/auth/sign-in")
  }

  // Await and parse search params
  const rawSearchParams = await searchParams
  const parsedParams = getTicketsSchema.parse(rawSearchParams)

  const promises = Promise.all([
    getTickets(parsedParams, session.user.id), // Seller sees only their tickets
    getTicketStatusCounts(session.user.id),
    getTicketPriorityCounts(session.user.id),
    getAssignableUsers(),
  ])

  return (
    <Shell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Support Tickets</h1>
          <p className="text-muted-foreground">
            Create and track your support requests
          </p>
        </div>

        <Suspense
          fallback={
            <DataTableSkeleton
              columnCount={6}
              filterCount={2}
              cellWidths={["10rem", "40rem", "12rem", "12rem", "8rem", "8rem"]}
              shrinkZero
            />
          }
        >
          <TicketsTable
            promises={promises}
            isAdminContext={false}
            dashboardPath="seller"
            useCreateDialog={true}
          />
        </Suspense>
      </div>
    </Shell>
  )
}
