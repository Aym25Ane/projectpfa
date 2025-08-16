"use client"

import { Badge } from "@/components/ui/badge"
import { formatCurrency } from "@/lib/utils"
import { TrendingUp, DollarSign } from "lucide-react"
import type { ProductDetailData } from "../types"

interface ProductPricingProps {
  product: ProductDetailData
}

export function ProductPricing({ product }: ProductPricingProps) {
  // Calculate percentages for visual representation
  const maxPrice = Math.max(
    product.buyPrice,
    product.sellingPrice,
    product.affiliatePrice,
    product.wareHousePrice
  )

  const buyPercent = (product.buyPrice / maxPrice) * 100
  const sellingPercent = (product.sellingPrice / maxPrice) * 100
  const affiliatePercent = (product.affiliatePrice / maxPrice) * 100
  const warehousePercent = (product.wareHousePrice / maxPrice) * 100

  // Calculate profit margins
  const sellingMargin = ((product.sellingPrice - product.buyPrice) / product.buyPrice) * 100
  const affiliateMargin = ((product.affiliatePrice - product.buyPrice) / product.buyPrice) * 100
  const warehouseMargin = ((product.wareHousePrice - product.buyPrice) / product.buyPrice) * 100

  const priceData = [
    {
      label: "Buy Price",
      amount: product.buyPrice,
      percent: buyPercent,
      color: "bg-blue-500",
      margin: null,
    },
    {
      label: "Selling Price",
      amount: product.sellingPrice,
      percent: sellingPercent,
      color: "bg-green-500",
      margin: sellingMargin,
    },
    {
      label: "Affiliate Price",
      amount: product.affiliatePrice,
      percent: affiliatePercent,
      color: "bg-purple-500",
      margin: affiliateMargin,
    },
    {
      label: "Warehouse Price",
      amount: product.wareHousePrice,
      percent: warehousePercent,
      color: "bg-amber-500",
      margin: warehouseMargin,
    },
  ]

  const highestMargin = Math.max(sellingMargin, affiliateMargin, warehouseMargin)
  const highestMarginType = 
    sellingMargin === highestMargin ? "Selling Price" :
    affiliateMargin === highestMargin ? "Affiliate Price" :
    "Warehouse Price"

  return (
    <div className="space-y-6 p-6">
        {/* Price Bars */}
        <div className="space-y-4">
          {priceData.map((price) => (
            <div key={price.label} className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{price.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    {formatCurrency(price.amount)}
                  </span>
                  {price.margin !== null && (
                    <Badge 
                      variant={price.margin >= 0 ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {price.margin >= 0 ? "+" : ""}
                      {price.margin.toFixed(1)}%
                    </Badge>
                  )}
                </div>
              </div>
              <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all ${price.color}`}
                  style={{ width: `${price.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Summary Cards */}
                {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 border rounded-lg">
            <div className="flex items-center text-sm text-muted-foreground mb-1">
              <TrendingUp className="mr-1 h-4 w-4" />
              Highest Margin
            </div>
            <div className="text-2xl font-bold">
              {highestMargin.toFixed(1)}%
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {highestMarginType}
            </div>
          </div>

          <div className="p-4 border rounded-lg">
            <div className="text-sm text-muted-foreground mb-1">Price Range</div>
            <div className="text-2xl font-bold">
              {formatCurrency(maxPrice - product.buyPrice)}
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              Highest - Lowest
            </div>
          </div>
        </div>

        {/* Detailed Breakdown */}
        <div className="space-y-3 pt-2 border-t">
          <div className="text-sm font-medium">Pricing Details</div>
          <div className="grid grid-cols-1 gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Base Cost:</span>
              <span className="font-medium">{formatCurrency(product.buyPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Markup Range:</span>
              <span className="font-medium">
                {Math.min(sellingMargin, affiliateMargin, warehouseMargin).toFixed(1)}% - {highestMargin.toFixed(1)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Revenue Range:</span>
              <span className="font-medium">
                {formatCurrency(Math.min(product.sellingPrice, product.affiliatePrice, product.wareHousePrice))} - {formatCurrency(maxPrice)}
              </span>
            </div>
          </div>
        </div>
    </div>
  )
}
