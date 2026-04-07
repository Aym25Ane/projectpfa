"use client"

import { Package2 } from "lucide-react"

import type { TransferProduct } from "../types"

import { ProductTransferCard } from "./product-transfer-card"

interface ProductTransferGridProps {
  products: TransferProduct[]
  isLoading?: boolean
}

export function ProductTransferGrid({
  products,
  isLoading,
}: ProductTransferGridProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-64 rounded-lg border bg-card animate-pulse"
          />
        ))}
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package2 className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <div className="text-lg font-medium mb-2">No Products Found</div>
        <div className="text-muted-foreground max-w-md">
          No products match your current filters. Try adjusting your search
          criteria or clearing the filters.
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <ProductTransferCard key={product.id} product={product} />
      ))}
    </div>
  )
}
