"use client"

import { TrendingUp, Users } from "lucide-react"

import type { ProductDetailData } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

interface ProductPricingProps {
  product: ProductDetailData
}

export function ProductPricing({ product }: ProductPricingProps) {
  // Calculate percentages for visual representation
  const relevantPrices = [
    product.buyPrice,
    product.sellingPrice,
    product.posPrice,
    product.wareHousePrice,
  ] as number[]

  if (product.oldPrice) {
    relevantPrices.push(product.oldPrice)
  }

  const maxPrice = Math.max(...relevantPrices)
  const safeMaxPrice = maxPrice <= 0 ? 1 : maxPrice
  const buyPercent = (product.buyPrice / safeMaxPrice) * 100
  const sellingPercent = (product.sellingPrice / safeMaxPrice) * 100
  const posPercent = (product.posPrice / safeMaxPrice) * 100
  const warehousePercent = (product.wareHousePrice / safeMaxPrice) * 100
  const oldPercent = product.oldPrice
    ? (product.oldPrice / safeMaxPrice) * 100
    : null

  // Calculate profit margins
  const hasBuyPrice = product.buyPrice > 0
  const computeMargin = (amount: number) =>
    hasBuyPrice ? ((amount - product.buyPrice) / product.buyPrice) * 100 : null

  const sellingMargin = computeMargin(product.sellingPrice)
  const posMargin = computeMargin(product.posPrice)
  const warehouseMargin = computeMargin(product.wareHousePrice)
  const oldMargin = product.oldPrice ? computeMargin(product.oldPrice) : null

  type PriceDatum = {
    label: string
    amount: number
    percent: number
    color: string
    margin: number | null
  }

  const priceData: PriceDatum[] = [
    {
      label: "Buy Price",
      amount: product.buyPrice,
      percent: buyPercent,
      color: "bg-blue-500",
      margin: null,
    },
    ...(product.oldPrice
      ? [
          {
            label: "Old Price",
            amount: product.oldPrice,
            percent: oldPercent ?? 0,
            color: "bg-zinc-500",
            margin: oldMargin,
          } satisfies PriceDatum,
        ]
      : []),
    {
      label: "Selling Price",
      amount: product.sellingPrice,
      percent: sellingPercent,
      color: "bg-green-500",
      margin: sellingMargin,
    },
    {
      label: "POS Price",
      amount: product.posPrice,
      percent: posPercent,
      color: "bg-purple-500",
      margin: posMargin,
    },
    {
      label: "Warehouse Price",
      amount: product.wareHousePrice,
      percent: warehousePercent,
      color: "bg-amber-500",
      margin: warehouseMargin,
    },
  ]

  const marginEntries = priceData.filter((price) => price.margin !== null)
  const highestMarginEntry =
    marginEntries.length > 0
      ? marginEntries.reduce((prev, current) =>
          (current.margin as number) > (prev.margin as number) ? current : prev
        )
      : null
  const lowestMarginEntry =
    marginEntries.length > 0
      ? marginEntries.reduce((prev, current) =>
          (current.margin as number) < (prev.margin as number) ? current : prev
        )
      : null

  const highestMargin = highestMarginEntry?.margin ?? 0
  const highestMarginType = highestMarginEntry?.label ?? "N/A"
  const lowestMargin = lowestMarginEntry?.margin ?? 0

  const publicPrices = [
    product.sellingPrice,
    product.posPrice,
    product.wareHousePrice,
  ] as number[]

  if (product.oldPrice) {
    publicPrices.push(product.oldPrice)
  }

  const revenueMin = Math.min(...publicPrices)
  const revenueMax = Math.max(...publicPrices)
  const priceSpread = maxPrice - Math.min(...relevantPrices)
  const specialSellerPrices = product.specialSellerPrices ?? []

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
            <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${price.color}`}
                style={{ width: `${price.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <Separator />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <div className="mb-1 flex items-center text-sm text-muted-foreground">
            <TrendingUp className="mr-1 h-4 w-4" />
            Highest Margin
          </div>
          <div className="text-2xl font-bold">
            {highestMarginEntry ? `${highestMargin.toFixed(1)}%` : "N/A"}
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            {highestMarginType}
          </div>
        </div>

        <div className="rounded-lg border p-4">
          <div className="mb-1 text-sm text-muted-foreground">Price Range</div>
          <div className="text-2xl font-bold">
            {formatCurrency(priceSpread)}
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            Highest - Lowest
          </div>
        </div>
      </div>

      <Separator />

      {/* Detailed Breakdown */}
      <div className="space-y-3 pt-2">
        <div className="text-sm font-medium">Pricing Details</div>
        <div className="grid grid-cols-1 gap-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Base Cost:</span>
            <span className="font-medium">
              {formatCurrency(product.buyPrice)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Markup Range:</span>
            <span className="font-medium">
              {marginEntries.length > 0
                ? `${lowestMargin.toFixed(1)}% - ${highestMargin.toFixed(1)}%`
                : "N/A"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Revenue Range:</span>
            <span className="font-medium">
              {formatCurrency(revenueMin)} - {formatCurrency(revenueMax)}
            </span>
          </div>
        </div>
      </div>

      {specialSellerPrices.length > 0 && (
        <>
          <Separator />
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Users className="h-4 w-4" />
              Special Seller Pricing
              <Badge variant="outline" className="text-xs">
                {specialSellerPrices.length}
              </Badge>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {specialSellerPrices.map((price) => {
                const sellerName = [
                  price.seller?.firstName,
                  price.seller?.lastName,
                ]
                  .filter(Boolean)
                  .join(" ")
                const sellerMargin = computeMargin(price.price)

                return (
                  <div key={price.id} className="rounded-lg border p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">
                          {sellerName || "Unknown Seller"}
                        </p>
                        {price.seller?.email && (
                          <p className="text-xs text-muted-foreground">
                            {price.seller.email}
                          </p>
                        )}
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {formatCurrency(price.price)}
                      </Badge>
                    </div>
                    {sellerMargin !== null && (
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Margin vs buy:
                        </span>
                        <span
                          className={
                            sellerMargin >= 0
                              ? "font-medium text-green-600"
                              : "font-medium text-destructive"
                          }
                        >
                          {sellerMargin >= 0 ? "+" : ""}
                          {sellerMargin.toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
