import * as React from "react"
import { notFound } from "next/navigation"

import { Shell } from "@/components/shell"
import { getStockRequestById } from "@/components/dashboards/stock-requests/_lib/queries"

interface WarehouseIncomingStockRequestDetailPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function WarehouseIncomingStockRequestDetailPage(
  props: WarehouseIncomingStockRequestDetailPageProps
) {
  const params = await props.params
  const stockRequest = await getStockRequestById(params.id, "warehouse")

  if (!stockRequest) {
    notFound()
  }

  // TODO: Add warehouse authorization check here
  // Ensure the current user's warehouse matches stockRequest.requestingWarehouseId

  return (
    <Shell className="gap-4">
      <div className="space-y-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Stock Request Details
          </h1>
          <p className="text-muted-foreground">
            Request #{stockRequest.requestNumber}
          </p>
        </div>
      </div>

      {/* TODO: Add detailed view component */}
      <div className="rounded-lg border p-6">
        <h2 className="text-lg font-semibold mb-4">Request Information</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="text-sm font-medium text-muted-foreground">Status:</span>
            <p className="text-sm">{stockRequest.status}</p>
          </div>
          <div>
            <span className="text-sm font-medium text-muted-foreground">Priority:</span>
            <p className="text-sm">{stockRequest.priority}</p>
          </div>
          <div>
            <span className="text-sm font-medium text-muted-foreground">Requested by:</span>
            <p className="text-sm">
              {stockRequest.requester.firstName} {stockRequest.requester.lastName}
            </p>
          </div>
          <div>
            <span className="text-sm font-medium text-muted-foreground">From:</span>
            <p className="text-sm">
              {stockRequest.sourceWarehouse?.name || "Main Stock"}
            </p>
          </div>
        </div>
        
        {stockRequest.requestNotes && (
          <div className="mt-4">
            <span className="text-sm font-medium text-muted-foreground">Notes:</span>
            <p className="text-sm mt-1">{stockRequest.requestNotes}</p>
          </div>
        )}
      </div>

      {/* Items list */}
      <div className="rounded-lg border p-6">
        <h2 className="text-lg font-semibold mb-4">Requested Items</h2>
        <div className="space-y-2">
          {stockRequest.items.map((item) => (
            <div key={item.id} className="flex justify-between items-center py-2 border-b">
              <div>
                <p className="text-sm font-medium">Item #{item.id}</p>
              </div>
              <div className="text-right">
                <p className="text-sm">
                  Requested: {item.requestedQuantity}
                  {item.approvedQuantity && (
                    <span className="ml-2 text-muted-foreground">
                      | Approved: {item.approvedQuantity}
                    </span>
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  )
}

export const metadata = {
  title: "Stock Request Details",
  description: "View detailed information about a stock request",
}
