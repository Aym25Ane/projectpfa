"use client"

import { useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  LayoutGrid,
  ScanBarcode,
  ShoppingCart,
} from "lucide-react"

import type { TransferProduct } from "../types"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataTablePagination } from "@/components/data-table/data-table-pagination"
import { ProductTransferGrid } from "./product-transfer-grid"
import { useTransferCart } from "./transfer-cart-provider"
import { TransferBarcodeScanner } from "./transfer-barcode-scanner"
import { TransferCartTable } from "./transfer-cart-table"
import { TransferCheckoutDialog } from "./transfer-checkout-dialog"
import { TransferLiveCart } from "./transfer-live-cart"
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
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)

  const { cart, clearCart } = useTransferCart()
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
    params.set("page", "1")
    const next = params.toString()
    router.replace(next ? `${pathname}?${next}` : pathname)
  }

  const onCheckoutSuccess = () => {
    setIsCheckoutOpen(false)
    clearCart()
  }

  return (
    <>
      <Tabs defaultValue="scan" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="scan" className="flex items-center gap-2">
            <ScanBarcode className="h-4 w-4" />
            <span className="hidden sm:inline">Scan Mode</span>
            <span className="sm:hidden">Scan</span>
            {cartQuantity > 0 && (
              <Badge variant="secondary" className="text-xs">
                {cartQuantity}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="products" className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden sm:inline">Browse Products</span>
            <span className="sm:hidden">Products</span>
          </TabsTrigger>
          <TabsTrigger value="cart" className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4" />
            Cart
            {cartItems > 0 && (
              <Badge variant={cartQuantity > 0 ? "default" : "outline"}>
                {cartItems}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ────────────────────────────────────────────────────────
            SCAN MODE — Scanner on the left, live cart on the right
            ──────────────────────────────────────────────────────── */}
        <TabsContent value="scan" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_420px]">
            {/* Left column: Scanner */}
            <div className="space-y-4">
              <TransferBarcodeScanner />

              {/* Quick info */}
              <Card>
                <CardContent className="py-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <div className="h-2 w-2 rounded-full bg-green-500" />
                      <span>Scan adds +1 to cart</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="h-2 w-2 rounded-full bg-yellow-500" />
                      <span>Queue processes in order</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="h-2 w-2 rounded-full bg-blue-500" />
                      <span>Stock verified on every scan</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right column: Live cart (always visible while scanning) */}
            <div className="lg:sticky lg:top-4 lg:self-start">
              <Card className="overflow-hidden">
                <CardHeader className="pb-3 bg-muted/30">
                  <CardTitle className="flex items-center justify-between text-base">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4" />
                      Live Cart
                    </div>
                    {cartItems > 0 && (
                      <div className="flex gap-1.5">
                        <Badge
                          variant="outline"
                          className="text-xs tabular-nums"
                        >
                          {cartItems} items
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="text-xs tabular-nums"
                        >
                          {cartQuantity} qty
                        </Badge>
                      </div>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3">
                  <div className="max-h-[calc(100vh-320px)] min-h-[300px] flex flex-col">
                    <TransferLiveCart
                      onCheckout={() => setIsCheckoutOpen(true)}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ────────────────────────────────────────────────────────
            BROWSE PRODUCTS — Classic product grid
            ──────────────────────────────────────────────────────── */}
        <TabsContent value="products" className="space-y-6 mt-4">
          <TransferSearchFilters categories={categories} />
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {pagination.total === 0
                  ? "No products to display"
                  : `Showing ${(currentPage - 1) * currentPerPage + 1} to ${Math.min(currentPage * currentPerPage, pagination.total)} of ${pagination.total} products`}
              </p>
            </div>

            <ProductTransferGrid products={products} />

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

        {/* ────────────────────────────────────────────────────────
            CART — Full cart table with checkout
            ──────────────────────────────────────────────────────── */}
        <TabsContent value="cart" className="py-4">
          <TransferCartTable warehouses={warehouses} />
        </TabsContent>
      </Tabs>

      {/* Checkout dialog */}
      {isCheckoutOpen && (
        <TransferCheckoutDialog
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          cartItems={cart.items}
          warehouses={warehouses}
          onSuccess={onCheckoutSuccess}
        />
      )}
    </>
  )
}
