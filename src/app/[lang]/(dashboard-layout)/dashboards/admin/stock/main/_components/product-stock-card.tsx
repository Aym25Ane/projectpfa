"use client"

import * as React from "react"
import Image from "next/image"
import { AlertTriangle, Eye, Package, TrendingUp, XCircle } from "lucide-react"

import type { ProductStockOverview } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

// Simple blur placeholder for loading state
const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

interface ProductStockCardProps {
  product: ProductStockOverview
  onViewStock: (productId: number) => void
}

export function ProductStockCard({
  product,
  onViewStock,
}: ProductStockCardProps) {
  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(num)
  }

  const getStatusConfig = (status: ProductStockOverview["stockStatus"]) => {
    switch (status) {
      case "IN_STOCK":
        return {
          badge: (
            <Badge className="bg-green-500 hover:bg-green-600">
              ✅ In Stock
            </Badge>
          ),
          icon: <Package className="h-4 w-4 text-green-500" />,
          borderColor: "border-green-200",
        }
      case "LOW_STOCK":
        return {
          badge: (
            <Badge
              variant="destructive"
              className="bg-yellow-500 hover:bg-yellow-600"
            >
              ⚠️ Low Stock
            </Badge>
          ),
          icon: <AlertTriangle className="h-4 w-4 text-yellow-500" />,
          borderColor: "border-yellow-200",
        }
      case "OUT_OF_STOCK":
        return {
          badge: <Badge variant="destructive">❌ No Stock</Badge>,
          icon: <XCircle className="h-4 w-4 text-red-500" />,
          borderColor: "border-red-200",
        }
      default:
        return {
          badge: <Badge variant="secondary">Unknown</Badge>,
          icon: <Package className="h-4 w-4 text-gray-500" />,
          borderColor: "border-gray-200",
        }
    }
  }

  const statusConfig = getStatusConfig(product.stockStatus)

  return (
    <Card
      className={`transition-all duration-200 hover:shadow-lg hover:-translate-y-1 ${statusConfig.borderColor} border-2`}
    >
      <CardHeader className="pb-3">
        {/* Product Image */}
        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-gray-100">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              fill
              className="object-cover transition-transform duration-300 hover:scale-105"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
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

        {/* Product Info */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold truncate" title={product.name}>
                {product.name}
              </h3>
              <p className="text-sm text-muted-foreground">{product.code}</p>
            </div>
            {statusConfig.icon}
          </div>

          <Badge variant="outline" className="text-xs">
            {product.categoryName}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Stock Summary */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Total Items</p>
            <p className="font-semibold">
              {formatNumber(product.totalQuantity)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Available</p>
            <p className="font-semibold text-green-600">
              {formatNumber(product.availableQuantity)}
            </p>
          </div>
        </div>

        {/* Reserved Items (if any) */}
        {product.totalReserved > 0 && (
          <div className="text-sm">
            <p className="text-muted-foreground">Reserved</p>
            <p className="font-semibold text-orange-600">
              {formatNumber(product.totalReserved)}
            </p>
          </div>
        )}

        {/* Variants Info */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Variants</span>
          <Badge variant="secondary" className="text-xs">
            {product.variantCount}{" "}
            {product.variantCount === 1 ? "variant" : "variants"}
          </Badge>
        </div>

        {/* Total Value */}
        <div className="flex items-center justify-between text-sm border-t pt-3">
          <span className="text-muted-foreground flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            Total Value
          </span>
          <span className="font-semibold">
            {formatPrice(product.totalValue)}
          </span>
        </div>

        {/* Actions */}
        <Button
          onClick={() => onViewStock(product.id)}
          className="w-full"
          size="sm"
        >
          <Eye className="mr-2 h-4 w-4" />
          View Stock Details
        </Button>
      </CardContent>
    </Card>
  )
}
