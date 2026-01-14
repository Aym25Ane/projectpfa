import { ClipboardList } from "lucide-react"

import { getAdminPendingRequests } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions"
import { RequestCard } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/requests/_components/request-card"

interface WarehouseRequestsContentProps {
  warehouseId: number
}

export async function WarehouseRequestsContent({
  warehouseId,
}: WarehouseRequestsContentProps) {
  const { data, error } = await getAdminPendingRequests({ warehouseId })

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    )
  }

  if (!data || data.requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
        <ClipboardList className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-medium">No Pending Requests</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          All delivery requests for your warehouse have been processed.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{data.total}</span>
        pending request{data.total !== 1 ? "s" : ""} waiting for approval
      </div>

      {/* Request Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.requests.map((request) => (
          <RequestCard key={request.id} request={request} />
        ))}
      </div>

      {/* Pagination info */}
      {data.totalPages > 1 && (
        <div className="text-center text-sm text-muted-foreground">
          Page {data.page} of {data.totalPages}
        </div>
      )}
    </div>
  )
}
