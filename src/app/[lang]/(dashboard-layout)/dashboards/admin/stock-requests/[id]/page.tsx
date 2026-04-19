import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { getStockRequestById } from "@/components/dashboards/stock-requests/_lib/queries"
import { Shell } from "@/components/shell"

interface StockRequestDetailPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

export default async function AdminStockRequestDetailPage(
  props: StockRequestDetailPageProps
) {
  const params = await props.params
  const localizedHref = ensureLocalizedPathname(
    "/dashboards/admin/stock-requests",
    params.lang
  )
  const stockRequest = await getStockRequestById(params.id, "admin")

  if (!stockRequest) {
    notFound()
  }

  return (
    <Shell className="gap-4">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href={localizedHref}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Stock Request {stockRequest.requestNumber}
          </h1>
          <p className="text-muted-foreground">
            View and manage stock request details
          </p>
        </div>
      </div>

      <div className="grid gap-6">
        <div className="rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Request Information</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Status
              </p>
              <p className="text-sm">{stockRequest.status}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Priority
              </p>
              <p className="text-sm">{stockRequest.priority}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Requester
              </p>
              <p className="text-sm">
                {stockRequest.requester.firstName}{" "}
                {stockRequest.requester.lastName}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Requesting Warehouse
              </p>
              <p className="text-sm">{stockRequest.requestingWarehouse.name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Source
              </p>
              <p className="text-sm">
                {stockRequest.sourceType === "MAIN_STOCK"
                  ? "Main Warehouse"
                  : stockRequest.sourceWarehouse?.name || "Unknown"}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Total Items
              </p>
              <p className="text-sm">{stockRequest.items.length}</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Items Requested</h2>
          <div className="space-y-2">
            {stockRequest.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between py-2 border-b"
              >
                <div>
                  <p className="font-medium">
                    {item.productVariantAssignment.product.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {item.productVariantAssignment.productVariant.color?.name} -{" "}
                    {item.productVariantAssignment.productVariant.size?.name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm">Requested: {item.requestedQuantity}</p>
                  {item.approvedQuantity !== null && (
                    <p className="text-sm text-green-600">
                      Approved: {item.approvedQuantity}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {(stockRequest.requestNotes || stockRequest.adminNotes) && (
          <div className="rounded-lg border p-6">
            <h2 className="text-lg font-semibold mb-4">Notes</h2>
            {stockRequest.requestNotes && (
              <div className="mb-4">
                <p className="text-sm font-medium text-muted-foreground">
                  Request Notes
                </p>
                <p className="text-sm">{stockRequest.requestNotes}</p>
              </div>
            )}
            {stockRequest.adminNotes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Admin Notes
                </p>
                <p className="text-sm">{stockRequest.adminNotes}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </Shell>
  )
}

export const metadata = {
  title: "Stock Request Details",
  description: "View stock request details and manage approval workflow",
}
