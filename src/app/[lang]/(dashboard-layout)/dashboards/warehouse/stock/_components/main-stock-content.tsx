import {
  getCategories,
  getMainStockProducts,
  getMainStockStatistics,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/queries"
import { getMainStockSchema } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/validations"

import { ProductSearchFilters } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_components/product-search-filters"
import { ProductStockGrid } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_components/product-stock-grid"
import { StockStatistics } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_components/stock-statistics"

interface MainStockContentProps {
  searchParams: {
    page?: string
    perPage?: string
    search?: string
    category?: string | string[]
    status?: string | string[]
    sort?: string | string[]
  }
}

export default async function MainStockContent({
  searchParams,
}: MainStockContentProps) {
  // Validate and parse search params
  const input = getMainStockSchema.parse(searchParams)

  // Fetch data with warehouse role (sees warehouse prices, but no value shown)
  const [statistics, stockData, categories] = await Promise.all([
    getMainStockStatistics("warehouse"),
    getMainStockProducts(input),
    getCategories(),
  ])

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <StockStatistics statistics={statistics} showValue={false} />

      {/* Search and Filters */}
      <ProductSearchFilters categories={categories} />

      {/* Products Grid */}
      <ProductStockGrid
        data={stockData.data}
        pageCount={stockData.pageCount}
        total={stockData.total}
        page={stockData.page}
        perPage={stockData.perPage}
      />
    </div>
  )
}
