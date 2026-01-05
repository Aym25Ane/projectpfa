import { Suspense } from "react"
import { Building2, Loader2 } from "lucide-react"

import DeliveryCompaniesContent from "./_components/delivery-companies-content"

export default async function DeliveryCompaniesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // Await the searchParams promise
  const resolvedSearchParams = await searchParams

  return (
    <div className="container p-4">
      <div className="mb-6">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6" />
          <h1 className="text-2xl font-bold">Delivery Companies</h1>
        </div>
        <p className="text-muted-foreground mt-1">
          Manage delivery companies that your warehouses can work with.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex h-96 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        }
      >
        <DeliveryCompaniesContent searchParams={resolvedSearchParams} />
      </Suspense>
    </div>
  )
}
