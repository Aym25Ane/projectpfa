"use client"

import * as React from "react"
import Image from "next/image"
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Package,
  TrendingDown,
} from "lucide-react"

import type { AlertProduct } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Separator } from "@/components/ui/separator"

interface AlertsListProps {
  products: AlertProduct[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function AlertsList({ products, pagination }: AlertsListProps) {
  if (products.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 sm:py-16">
          <Package className="h-10 w-10 sm:h-12 sm:w-12 text-muted-foreground mb-3 sm:mb-4" />
          <h3 className="text-base sm:text-lg font-semibold mb-2">
            No Stock Alerts
          </h3>
          <p className="text-sm sm:text-base text-muted-foreground text-center max-w-md px-4">
            Great! All your products have adequate stock levels. Keep monitoring
            to maintain optimal inventory.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      {products.map((product) => (
        <AlertProductCard key={product.id} product={product} />
      ))}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6 sm:mt-8">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page === 1}
            onClick={() => {
              const params = new URLSearchParams(window.location.search)
              params.set("page", String(pagination.page - 1))
              window.history.pushState(
                null,
                "",
                `${window.location.pathname}?${params.toString()}`
              )
              window.location.reload()
            }}
            className="text-xs sm:text-sm"
          >
            Previous
          </Button>

          <span className="text-xs sm:text-sm text-muted-foreground px-2">
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page === pagination.totalPages}
            onClick={() => {
              const params = new URLSearchParams(window.location.search)
              params.set("page", String(pagination.page + 1))
              window.history.pushState(
                null,
                "",
                `${window.location.pathname}?${params.toString()}`
              )
              window.location.reload()
            }}
            className="text-xs sm:text-sm"
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}

interface AlertProductCardProps {
  product: AlertProduct
}

function AlertProductCard({ product }: AlertProductCardProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  const getAlertBadge = (alertLevel: string) => {
    switch (alertLevel) {
      case "out-of-stock":
        return (
          <Badge variant="destructive" className="gap-1">
            <AlertTriangle className="h-3 w-3" />
            Out of Stock
          </Badge>
        )
      case "low-stock":
        return (
          <Badge
            variant="secondary"
            className="gap-1 bg-yellow-100 text-yellow-800"
          >
            <TrendingDown className="h-3 w-3" />
            Low Stock
          </Badge>
        )
      default:
        return null
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "DH",
    }).format(amount)
  }

  const criticalVariants = product.variants.filter(
    (v) => v.alertLevel === "out-of-stock"
  )
  const lowStockVariants = product.variants.filter(
    (v) => v.alertLevel === "low-stock"
  )

  return (
    <Card className="overflow-hidden">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardContent className="p-0">
          {/* Main Product Info */}
          <div className="p-3 sm:p-4">
            <div className="flex items-start gap-3 sm:gap-4">
              {/* Product Image */}
              <div className="flex-shrink-0 w-12 h-12 sm:w-16 sm:h-16 bg-muted rounded-lg overflow-hidden">
                {product.image ? (
                  <Image
                    src={product.image}
                    alt={product.name}
                    width={10}
                    height={10}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="h-4 w-4 sm:h-6 sm:w-6 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Product Details */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm sm:text-lg leading-tight line-clamp-2">
                      {product.name}
                    </h3>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-1 text-xs sm:text-sm text-muted-foreground">
                      <span className="truncate">Code: {product.code}</span>
                      <Separator
                        orientation="vertical"
                        className="h-4 hidden sm:block"
                      />
                      <span className="truncate">{product.categoryName}</span>
                      <Separator
                        orientation="vertical"
                        className="h-4 hidden sm:block"
                      />
                      <span className="truncate">
                        {formatCurrency(product.wareHousePrice)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getAlertBadge(product.alertLevel)}
                  </div>
                </div>

                {/* Stock Summary */}
                <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-3 text-xs sm:text-sm">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <Package className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                    <span>
                      <span className="font-medium">
                        {product.totalQuantity}
                      </span>{" "}
                      total
                    </span>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2">
                    <div className="h-2 w-2 rounded-full bg-green-500" />
                    <span>
                      <span className="font-medium">
                        {product.availableQuantity}
                      </span>{" "}
                      available
                    </span>
                  </div>

                  {product.reservedQuantity > 0 && (
                    <div className="flex items-center gap-1 sm:gap-2">
                      <Clock className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                      <span>
                        <span className="font-medium">
                          {product.reservedQuantity}
                        </span>{" "}
                        reserved
                      </span>
                    </div>
                  )}

                  <div className="text-muted-foreground">
                    {product.variants.length} variant
                    {product.variants.length !== 1 ? "s" : ""}
                  </div>
                </div>
              </div>

              {/* Expand Button */}
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 sm:gap-2 flex-shrink-0"
                >
                  <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                  <span className="hidden sm:inline">Details</span>
                  {isOpen ? (
                    <ChevronUp className="h-3 w-3 sm:h-4 sm:w-4" />
                  ) : (
                    <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>

          {/* Collapsible Details Content */}
          <CollapsibleContent>
            <div className="border-t">
              <div className="p-3 sm:p-4">
                {/* Variants Details */}
                <div className="space-y-3 sm:space-y-4">
                  {criticalVariants.length > 0 && (
                    <div>
                      <h4 className="font-medium text-red-600 mb-2 flex items-center gap-2 text-sm sm:text-base">
                        <AlertTriangle className="h-3 w-3 sm:h-4 sm:w-4" />
                        Out of Stock ({criticalVariants.length})
                      </h4>
                      <div className="grid gap-2">
                        {criticalVariants.map((variant) => (
                          <VariantRow
                            key={variant.variantAssignmentId}
                            variant={variant}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {lowStockVariants.length > 0 && (
                    <div>
                      <h4 className="font-medium text-yellow-600 mb-2 flex items-center gap-2 text-sm sm:text-base">
                        <TrendingDown className="h-3 w-3 sm:h-4 sm:w-4" />
                        Low Stock ({lowStockVariants.length})
                      </h4>
                      <div className="grid gap-2">
                        {lowStockVariants.map((variant) => (
                          <VariantRow
                            key={variant.variantAssignmentId}
                            variant={variant}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CollapsibleContent>
        </CardContent>
      </Collapsible>
    </Card>
  )
}

interface VariantRowProps {
  variant: any
}

function VariantRow({ variant }: VariantRowProps) {
  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date))
  }

  const getVariantDisplay = () => {
    const parts = []
    if (variant.colorName) parts.push(variant.colorName)
    if (variant.sizeName) parts.push(variant.sizeName)
    if (variant.customType && variant.customValue) {
      parts.push(`${variant.customType}: ${variant.customValue}`)
    }
    return parts.length > 0 ? parts.join(" • ") : variant.variantName
  }

  return (
    <div className="p-3 sm:p-4 bg-muted/50 rounded-lg space-y-3 sm:space-y-0">
      {/* Variant Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex flex-col gap-1">
            <span className="font-medium text-sm">{getVariantDisplay()}</span>
            <Badge variant="outline" className="text-xs w-fit">
              SKU: {variant.sku}
            </Badge>
          </div>
        </div>

        {/* Stock Numbers - Mobile: Grid, Desktop: Flex */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-6 text-xs sm:text-sm">
          <div className="text-center">
            <div className="font-medium">{variant.quantity}</div>
            <div className="text-xs text-muted-foreground">Total</div>
          </div>

          <div className="text-center">
            <div className="font-medium text-green-600">
              {variant.availableQuantity}
            </div>
            <div className="text-xs text-muted-foreground">Available</div>
          </div>

          {variant.reservedQuantity > 0 && (
            <div className="text-center">
              <div className="font-medium text-yellow-600">
                {variant.reservedQuantity}
              </div>
              <div className="text-xs text-muted-foreground">Reserved</div>
            </div>
          )}

          <div className="text-center col-span-2 sm:col-span-1 sm:min-w-[80px]">
            <div className="text-xs text-muted-foreground">Last updated</div>
            <div className="text-xs font-medium">
              {formatDate(variant.lastMovementAt)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
