"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { ProductStockOverview } from "../types"

import { DataTablePagination } from "@/components/data-table/data-table-pagination"
import { ProductStockCard } from "./product-stock-card"
import { ProductStockDialog } from "./product-stock-dialog"

interface ProductStockGridProps {
  data: ProductStockOverview[]
  pageCount: number
  total: number
  page: number
  perPage: number
}

export function ProductStockGrid({
  data,
  pageCount,
  total,
  page,
  perPage,
}: ProductStockGridProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)

  const currentPage = page > 0 ? page : 1
  const currentPerPage = perPage > 0 ? perPage : 10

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
    const next = params.toString()
    router.replace(next ? `${pathname}?${next}` : pathname)
  }

  const handlePerPageChange = (perPage: number) => {
    const params = new URLSearchParams(searchParams)
    params.set("perPage", perPage.toString())
    params.set("page", "1") // Reset to first page
    const next = params.toString()
    router.replace(next ? `${pathname}?${next}` : pathname)
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="mx-auto max-w-md">
          <h3 className="text-lg font-semibold">No products found</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Try adjusting your search criteria or add products to your
            inventory.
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
          {total === 0
            ? "No products to display"
            : `Showing ${(currentPage - 1) * currentPerPage + 1} to ${Math.min(currentPage * currentPerPage, total)} of ${total} products`}
        </p>
      </div>

      {/* Products Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.map((product) => (
          <ProductStockCard
            key={product.id}
            product={product}
            onViewStock={handleViewStock}
          />
        ))}
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <DataTablePagination
          table={
            {
              getState: () => ({
                pagination: {
                  pageIndex: currentPage - 1,
                  pageSize: currentPerPage,
                },
              }),
              getPageCount: () => pageCount,
              setPageIndex: (pageIndex: number) =>
                handlePageChange(pageIndex + 1),
              setPageSize: handlePerPageChange,
              getCanPreviousPage: () => currentPage > 1,
              getCanNextPage: () => currentPage < pageCount,
              previousPage: () => handlePageChange(currentPage - 1),
              nextPage: () => handlePageChange(currentPage + 1),
            } as any
          }
          rowCount={total}
        />
      )}

      {/* Product Stock Dialog */}
      {selectedProductId && (
        <ProductStockDialog
          productId={selectedProductId}
          isOpen={isDialogOpen}
          onClose={handleCloseDialog}
        />
      )}
    </div>
  )
}
