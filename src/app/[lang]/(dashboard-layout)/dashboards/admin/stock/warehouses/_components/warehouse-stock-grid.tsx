"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { DataTablePagination } from "@/components/data-table/data-table-pagination"
import type { WarehouseStockProduct } from "../types"
import { WarehouseStockCard } from "./warehouse-stock-card"
import { WarehouseStockDialog } from "./warehouse-stock-dialog"


interface PaginationData {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface WarehouseStockGridProps {
  products: WarehouseStockProduct[]
  pagination: PaginationData
  warehouseId: number
}

export function WarehouseStockGrid({ products, pagination, warehouseId }: WarehouseStockGridProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [selectedProductId, setSelectedProductId] = React.useState<number | null>(null)
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)

  const currentPage = pagination.page
  const perPage = pagination.limit

  const handleViewStock = (productId: number) => {
    setSelectedProductId(productId)
    setIsDialogOpen(true)
  }

  const handleCloseDialog = () => {
    setIsDialogOpen(false)
    setSelectedProductId(null)
  }

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams)
    params.set("page", page.toString())
    router.replace(`${window.location.pathname}?${params.toString()}`)
  }

  const handlePerPageChange = (perPage: number) => {
    const params = new URLSearchParams(searchParams)
    params.set("limit", perPage.toString())
    params.set("page", "1") // Reset to first page
    router.replace(`${window.location.pathname}?${params.toString()}`)
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="mx-auto max-w-md">
          <h3 className="text-lg font-semibold">No products found</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Try adjusting your search criteria or filters.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {((currentPage - 1) * perPage) + 1} to {Math.min(currentPage * perPage, pagination.total)} of {pagination.total} products
        </p>
      </div>

      {/* Products Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((product) => (
          <WarehouseStockCard
            key={product.id}
            product={product}
            onViewStock={handleViewStock}
          />
        ))}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <DataTablePagination
          table={{
            getState: () => ({
              pagination: {
                pageIndex: currentPage - 1,
                pageSize: perPage,
              },
            }),
            getPageCount: () => pagination.totalPages,
            setPageIndex: (pageIndex: number) => handlePageChange(pageIndex + 1),
            setPageSize: handlePerPageChange,
            getCanPreviousPage: () => currentPage > 1,
            getCanNextPage: () => currentPage < pagination.totalPages,
            previousPage: () => handlePageChange(currentPage - 1),
            nextPage: () => handlePageChange(currentPage + 1),
          } as any}
        />
      )}

      {/* Product Stock Dialog */}
      {selectedProductId && (
        <WarehouseStockDialog
          productId={selectedProductId}
          warehouseId={warehouseId}
          productData={products.find(p => p.id === selectedProductId)}
          isOpen={isDialogOpen}
          onClose={handleCloseDialog}
        />
      )}
    </div>
  )
}
