"use client"

import * as React from "react"
import Image from "next/image"
import { Package } from "lucide-react"

import type { POSPriceMode, POSProduct } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

// Simple blur placeholder for loading state
const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

interface ProductBrowserCardProps {
  product: POSProduct
  priceMode: POSPriceMode
  onSelect: (product: POSProduct) => void
}

export function ProductBrowserCard({
  product,
  priceMode,
  onSelect,
}: ProductBrowserCardProps) {
  // Calculate total available stock for status badge
  const totalStock = product.productVariantAssignments.reduce(
    (total, assignment) => {
      if (!assignment.isActive) return total
      return (
        total +
        assignment.warehouseStocks.reduce(
          (stockTotal, stock) =>
            stockTotal + (stock.quantity - stock.reservedQuantity),
          0
        )
      )
    },
    0
  )

  const getStockStatus = () => {
    if (totalStock === 0) {
      return {
        badge: (
          <Badge variant="destructive" className="text-xs">
            Out of Stock
          </Badge>
        ),
        disabled: true,
      }
    }
    if (totalStock <= 5) {
      return {
        badge: (
          <Badge
            variant="destructive"
            className="bg-yellow-500 hover:bg-yellow-600 text-xs"
          >
            Low Stock
          </Badge>
        ),
        disabled: false,
      }
    }
    return {
      badge: (
        <Badge className="bg-green-500 hover:bg-green-600 text-xs">
          In Stock
        </Badge>
      ),
      disabled: false,
    }
  }

  const statusConfig = getStockStatus()
  const activePrice =
    priceMode === "bulk" ? product.sellingPrice : product.posPrice

  return (
    <Card
      className={`
        transition-all duration-200 hover:shadow-lg hover:-translate-y-1 
        cursor-pointer group overflow-hidden
        ${statusConfig.disabled ? "opacity-60" : "hover:bg-accent/50"}
      `}
      onClick={() => !statusConfig.disabled && onSelect(product)}
    >
      <div className="p-3">
        {/* Product Image */}
        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-gray-100 mb-3">
          {product.images && product.images.length > 0 ? (
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
              loading="lazy"
              decoding="async"
              placeholder="blur"
              blurDataURL={BLUR_PLACEHOLDER}
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Package className="h-12 w-12 text-muted-foreground" />
            </div>
          )}

          {/* Status Badge Overlay */}
          <div className="absolute right-2 top-2">{statusConfig.badge}</div>
        </div>

        {/* Product Name - Centered */}
        <div className="text-center">
          <h3
            className="font-semibold text-sm leading-tight line-clamp-2"
            title={product.name}
          >
            {product.name}
          </h3>
          <p className="mt-2 text-base font-semibold">
            {formatCurrency(activePrice)}
          </p>
        </div>
      </div>
    </Card>
  )
}
