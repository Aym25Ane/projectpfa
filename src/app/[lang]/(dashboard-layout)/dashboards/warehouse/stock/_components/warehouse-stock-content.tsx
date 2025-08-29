import { getMyWarehouseStockProducts, getCategories } from "../_lib/queries"
import { WarehouseStockFilters } from "./warehouse-stock-filters"
import { WarehouseStockGrid } from "./warehouse-stock-grid"

import type { WarehouseStockSearchParams } from "../types"

interface WarehouseStockContentProps {
  searchParams: WarehouseStockSearchParams
}

export async function WarehouseStockContent({ searchParams }: WarehouseStockContentProps) {
  // Log search params for debugging
  console.log("Search params received:", searchParams)
  
  const [stockData, categories] = await Promise.all([
    getMyWarehouseStockProducts(searchParams),
    getCategories()
  ])

  console.log("Stock data returned:", {
    productsCount: stockData.products.length,
    pagination: stockData.pagination
  })

  return (
    <div className="space-y-6">
      <WarehouseStockFilters categories={categories} />
      <WarehouseStockGrid 
        products={stockData.products}
        pagination={stockData.pagination}
      />
    </div>
  )
}
