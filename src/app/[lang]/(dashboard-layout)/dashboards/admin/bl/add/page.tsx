import * as React from "react"

import { getNewParcelCount, getNewParcelsForBL } from "../_lib/queries"
import { AddBLContent } from "../_components/add-bl-content"
import { Shell } from "@/components/shell"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export const dynamic = "force-dynamic"

async function AddBLPageContent() {
  const [newParcelCount, parcels] = await Promise.all([
    getNewParcelCount(),
    getNewParcelsForBL(),
  ])

  return <AddBLContent newParcelCount={newParcelCount} parcels={parcels} />
}

export default function AddBLPage() {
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
        <AddBLPageContent />
      </React.Suspense>
    </Shell>
  )
}
