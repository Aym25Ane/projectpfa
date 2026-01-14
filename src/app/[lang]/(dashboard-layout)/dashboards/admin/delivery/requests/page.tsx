import * as React from "react"
import { Users } from "lucide-react"

import { Shell } from "@/components/shell"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { RequestsContent } from "./_components/requests-content"

export const metadata = {
  title: "Delivery Requests",
  description: "Manage delivery personnel requests",
}

export default async function DeliveryRequestsPage() {
  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-500/10">
          <Users className="h-6 w-6 text-orange-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Delivery Requests</h1>
          <p className="text-muted-foreground">
            Review and approve delivery personnel requests
          </p>
        </div>
      </div>

      {/* Requests Table */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={6}
            filterCount={1}
            cellWidths={["12rem", "10rem", "12rem", "8rem", "8rem", "8rem"]}
            shrinkZero
          />
        }
      >
        <RequestsContent />
      </React.Suspense>
    </Shell>
  )
}
