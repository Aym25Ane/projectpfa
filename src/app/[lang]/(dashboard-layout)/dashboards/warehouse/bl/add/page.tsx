import * as React from "react"
import { redirect } from "next/navigation"

import { resolveLocaleParam } from "@/lib/locale"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { WarehouseUnifiedAddBLContent } from "../_components/warehouse-unified-add-bl-content"
import { Shell } from "@/components/shell"
import { getCurrentUserWarehouseId } from "../../_lib/warehouse-context"
import {
  getNewInternalParcelCountForWarehouse,
  getNewInternalParcelsForBLByWarehouse,
  getNewParcelCountForWarehouse,
  getNewParcelsForBLByWarehouse,
} from "../_lib/queries"

export const dynamic = "force-dynamic"

interface WarehouseAddBLPageProps {
  params: Promise<{ lang: string }>
}

async function AddBLPageContent({ warehouseId }: { warehouseId: number }) {
  const [
    externalNewParcelCount,
    externalParcels,
    internalNewParcelCount,
    internalParcels,
  ] = await Promise.all([
    getNewParcelCountForWarehouse(warehouseId),
    getNewParcelsForBLByWarehouse(warehouseId),
    getNewInternalParcelCountForWarehouse(warehouseId),
    getNewInternalParcelsForBLByWarehouse(warehouseId),
  ])

  return (
    <WarehouseUnifiedAddBLContent
      warehouseId={warehouseId}
      externalNewParcelCount={externalNewParcelCount}
      externalParcels={externalParcels}
      internalNewParcelCount={internalNewParcelCount}
      internalParcels={internalParcels}
    />
  )
}

export default async function WarehouseAddBLPage(
  props: WarehouseAddBLPageProps
) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)

  const warehouseId = await getCurrentUserWarehouseId()

  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  return (
    <Shell className="gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Add New BL</h1>
        <p className="text-muted-foreground">
          Create a new Bon de Livraison for parcels ready for pickup
        </p>
      </div>

      <React.Suspense
        fallback={
          <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
            <Card className="w-full max-w-md p-6">
              <div className="text-center space-y-6">
                <Skeleton className="h-8 w-48 mx-auto" />
                <Skeleton className="h-24 w-32 mx-auto" />
                <Skeleton className="h-4 w-64 mx-auto" />
                <Skeleton className="h-10 w-full" />
              </div>
            </Card>
          </div>
        }
      >
        <AddBLPageContent warehouseId={warehouseId} />
      </React.Suspense>
    </Shell>
  )
}
