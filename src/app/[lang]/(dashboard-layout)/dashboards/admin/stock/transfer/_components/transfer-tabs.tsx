"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { TransferProduct } from "../types"

import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataTablePagination } from "@/components/data-table/data-table-pagination"
import { ProductTransferGrid } from "./product-transfer-grid"
import { useTransferCart } from "./transfer-cart-provider"
import { TransferCartTable } from "./transfer-cart-table"
import { TransferSearchFilters } from "./transfer-search-filters"

interface TransferTabsProps {
  products: TransferProduct[]
  categories: Array<{ id: number; name: string; slug: string }>
  warehouses: Array<{
    id: number
    name: string
    address: string
    city: string
    managerName: string
    isActive: boolean
  }>
  pagination: {
    page: number
    perPage: number
    total: number
    pageCount: number
  }
}

export function TransferTabs({
  products,
  categories,
  warehouses,
  pagination,
}: TransferTabsProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  
  const { cart } = useTransferCart()
  const cartQuantity = cart.totalQuantity
  const cartItems = cart.totalItems

  const currentPage = pagination.page > 0 ? pagination.page : 1
  const currentPerPage = pagination.perPage > 0 ? pagination.perPage : 12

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

  return (
    <Tabs defaultValue="products" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="products">Products</TabsTrigger>
        <TabsTrigger value="cart" className="flex items-center gap-2">
          Cart Items
          <Badge variant={cartQuantity > 0 ? "default" : "outline"}>
            {cartItems} items
          </Badge>
          <Badge variant="secondary">{cartQuantity} qty</Badge>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="products" className="space-y-6">
        <TransferSearchFilters categories={categories} />
        <div className="space-y-4">
          {/* Results Count */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {pagination.total === 0
                ? "No products to display"
                : `Showing ${(currentPage - 1) * currentPerPage + 1} to ${Math.min(currentPage * currentPerPage, pagination.total)} of ${pagination.total} products`}
            </p>
          </div>

          {/* Products Grid */}
          <ProductTransferGrid products={products} />

          {/* Pagination */}
          {pagination.pageCount > 1 && (
            <DataTablePagination
              table={
                {
                  getState: () => ({
                    pagination: {
                      pageIndex: currentPage - 1,
                      pageSize: currentPerPage,
                    },
                  }),
                  getPageCount: () => pagination.pageCount,
                  setPageIndex: (pageIndex: number) =>
                    handlePageChange(pageIndex + 1),
                  setPageSize: handlePerPageChange,
                  getCanPreviousPage: () => currentPage > 1,
                  getCanNextPage: () => currentPage < pagination.pageCount,
                  previousPage: () => handlePageChange(currentPage - 1),
                  nextPage: () => handlePageChange(currentPage + 1),
                } as any
              }
              rowCount={pagination.total}
            />
          )}
        </div>
      </TabsContent>

      <TabsContent value="cart" className="py-4">
        <TransferCartTable warehouses={warehouses} />
      </TabsContent>
    </Tabs>
  )
}
