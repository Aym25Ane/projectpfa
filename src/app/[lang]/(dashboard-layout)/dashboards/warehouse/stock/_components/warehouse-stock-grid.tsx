"use client"

import * as React from "react"
import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { DataTablePagination } from "@/components/data-table/data-table-pagination"
import { WarehouseStockCard } from "./warehouse-stock-card"
import { WarehouseStockDialog } from "./warehouse-stock-dialog"

import type { WarehouseStockProduct } from "../types"

interface WarehouseStockGridProps {
  products: WarehouseStockProduct[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function WarehouseStockGrid({ 
  products, 
  pagination 
}: WarehouseStockGridProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedProduct, setSelectedProduct] = useState<{ id: number; data?: WarehouseStockProduct } | null>(null)

  const currentPage = pagination.page
  const perPage = pagination.limit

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

  const handleViewStock = (productId: number) => {
    const productData = products.find(p => p.id === productId)
    setSelectedProduct({ id: productId, data: productData })
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-muted p-3 mb-4">
          <svg
            className="h-6 w-6 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2M4 13h2m13-8V4a1 1 0 00-1-1H7a1 1 0 00-1 1v1m13 0H6"
            />
          </svg>
        </div>
        <h3 className="text-lg font-medium">No products found</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Try adjusting your search or filter criteria
        </p>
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
        <div className="border-t pt-4">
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
              getFilteredSelectedRowModel: () => ({ rows: [] }),
              getFilteredRowModel: () => ({ rows: new Array(pagination.total) }),
            } as any}
          />
        </div>
      )}

      {/* Stock Detail Dialog */}
      <WarehouseStockDialog
        productId={selectedProduct?.id || 0}
        productData={selectedProduct?.data}
        isOpen={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  )
}
