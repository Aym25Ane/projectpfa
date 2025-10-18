import { Suspense } from "react"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { WarehouseSelector } from "./_components/warehouse-selector"
import { InventoryContent } from "./_components/inventory-content"
import { getWarehousesForSeller } from "./_lib/queries"
import { sellerInventorySearchParamsSchema } from "./_lib/validations"
import type { SellerInventorySearchParams } from "./types"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

export const metadata: Metadata = {
  title: "Product Inventory",
  description: "Browse and request products from available warehouses",
}

interface SellerInventoryPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SellerInventorySearchParams>
}

export default async function SellerInventoryPage({ 
  params,
  searchParams 
}: SellerInventoryPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const resolvedSearchParams = await searchParams
  const validatedParams = sellerInventorySearchParamsSchema.parse(resolvedSearchParams)

  const [dictionary, warehouses] = await Promise.all([
    getDictionary(locale),
    getWarehousesForSeller(),
  ])
  
  const inventoryDict = dictionary.sellerDashboard.inventory
  
  if (warehouses.length === 0) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-8">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold">{inventoryDict.emptyStates.noWarehouses.title}</h1>
          <p className="text-muted-foreground">
            {inventoryDict.emptyStates.noWarehouses.description}
          </p>
        </div>
      </div>
    )
  }

  // Get the selected warehouse (default to first if not specified)
  const selectedWarehouseId = validatedParams.warehouseId || warehouses[0].id

  // Verify the selected warehouse is valid
  const selectedWarehouse = warehouses.find(w => w.id === selectedWarehouseId)
  if (!selectedWarehouse) {
    notFound()
  }

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Warehouse Selector */}
      <div className="mb-6">
        <WarehouseSelector
          warehouses={warehouses}
          selectedWarehouseId={selectedWarehouseId}
          dictionary={inventoryDict.warehouseSelector}
          locale={locale}
        />
      </div>

      {/* Content with Suspense */}
      <Suspense 
        key={selectedWarehouseId}
        fallback={
          <div className="space-y-4">
            <div className="grid gap-4 sm:gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          </div>
        }
      >
        <InventoryContent 
          warehouseId={selectedWarehouseId} 
          dictionary={inventoryDict}
          locale={locale}
        />
      </Suspense>
    </div>
  )
}
