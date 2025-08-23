"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import Link from "next/link"

import type { TransferProduct } from "../types"
import { TransferSearchFilters } from "./transfer-search-filters"
import { ProductTransferGrid } from "./product-transfer-grid"
import { TransferCartTable } from "./transfer-cart-table"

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
    total: number
    totalPages: number
  }
  params: {
    page: number
  }
  searchParams: Record<string, string | string[] | undefined>
}

export function TransferTabs({ 
  products, 
  categories, 
  warehouses,
  pagination, 
  params, 
  searchParams 
}: TransferTabsProps) {
  return (
    <Tabs defaultValue="products" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="products">Products</TabsTrigger>
        <TabsTrigger value="cart">Cart Items</TabsTrigger>
      </TabsList>
      
      <TabsContent value="products" className="space-y-6">
        <TransferSearchFilters categories={categories} />
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              {products.length === 0 ? (
                "No products found"
              ) : (
                <>
                  Showing {products.length} of {pagination.total} products
                  {params.page > 1 && ` (Page ${params.page})`}
                </>
              )}
            </div>
          </div>
          <ProductTransferGrid products={products} />
          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              {params.page > 1 && (
                <Button variant="outline" asChild>
                  <Link href={`?${new URLSearchParams({ 
                    ...Object.fromEntries(Object.entries(searchParams).filter(([key]) => key !== 'page')),
                    page: (params.page - 1).toString() 
                  }).toString()}`}>
                    Previous
                  </Link>
                </Button>
              )}
              <span className="text-sm text-muted-foreground">
                Page {params.page} of {pagination.totalPages}
              </span>
              {params.page < pagination.totalPages && (
                <Button variant="outline" asChild>
                  <Link href={`?${new URLSearchParams({ 
                    ...Object.fromEntries(Object.entries(searchParams).filter(([key]) => key !== 'page')),
                    page: (params.page + 1).toString() 
                  }).toString()}`}>
                    Next
                  </Link>
                </Button>
              )}
            </div>
          )}
        </div>
      </TabsContent>
      
      <TabsContent value="cart" className="py-4">
        <TransferCartTable warehouses={warehouses} />
      </TabsContent>
    </Tabs>
  )
}
