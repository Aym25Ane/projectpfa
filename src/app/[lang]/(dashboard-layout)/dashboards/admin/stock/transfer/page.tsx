import { Suspense } from "react"

import { Skeleton } from "@/components/ui/skeleton"

import { 
  getTransferProducts, 
  getWarehouses, 
  getTransferCategories 
} from "./_lib/queries"
import { transferSearchParamsSchema } from "./_lib/validations"
import { TransferCartProvider } from "./_components/transfer-cart-provider"
import { TransferTabs } from "./_components/transfer-tabs"

type SearchParams = Record<string, string | string[] | undefined>

interface TransferPageProps {
  searchParams: Promise<SearchParams>
}

async function TransferContent({ searchParams }: { searchParams: SearchParams }) {
  // Validate and parse search parameters
  const params = transferSearchParamsSchema.parse(searchParams)
  
  // Fetch data in parallel
  const [productsData, warehouses, categories] = await Promise.all([
    getTransferProducts(params),
    getWarehouses(),
    getTransferCategories(),
  ])

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <TransferTabs
        products={productsData.products}
        categories={categories}
        warehouses={warehouses}
        pagination={productsData.pagination}
        params={params}
        searchParams={searchParams}
      />
    </div>
  )
}

function TransferLoadingSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-32" />
        </div>
      </div>

      {/* Filters Skeleton */}
      <div className="space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-32" />
        </div>
      </div>

      {/* Grid Skeleton */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-64" />
        ))}
      </div>
    </div>
  )
}

export default async function TransferPage(props: TransferPageProps) {
  const searchParams = await props.searchParams
  
  return (
    <TransferCartProvider>
      <div className="container mx-auto py-6">
        <Suspense fallback={<TransferLoadingSkeleton />}>
          <TransferContent searchParams={searchParams} />
        </Suspense>
      </div>
    </TransferCartProvider>
  )
}
