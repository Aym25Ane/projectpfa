"use client"

import * as React from "react"
import { Star } from "lucide-react"

import styles from "./product-info.module.css"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { ProductInfoProps } from "../types"

import { cn, formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { DynamicIcon } from "@/components/dynamic-icon"
import { ProductFeedback } from "./product-feedback"
import { ProductVariants } from "./product-variants"

// Rich text editor component for rendering HTML content
function RichTextRenderer({ content }: { content: string }) {
  return (
    <div
      className="prose prose-sm max-w-none prose-gray dark:prose-invert 
                 prose-headings:font-semibold prose-p:leading-relaxed 
                 prose-ul:my-2 prose-li:my-1 prose-strong:font-medium
                 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
      dangerouslySetInnerHTML={{ __html: content }}
      dir="rtl"
    />
  )
}

interface ExtendedProductInfoProps extends ProductInfoProps {
  dictionary: SellerDashboardDictionary["inventory"]["productDetail"]
  locale: LocaleType
}

export function ProductInfo({
  product,
  dictionary,
  locale,
}: ExtendedProductInfoProps) {
  const getStockLevelLabel = () => {
    if (product.availableStock === 0)
      return dictionary.info.stockLevels.outOfStock
    if (product.availableStock <= 5) return dictionary.info.stockLevels.lowStock
    if (product.availableStock <= 20) return dictionary.info.stockLevels.inStock
    return dictionary.info.stockLevels.highStock
  }

  const getVariantTypeLabel = () => {
    if (product.variantType === "COLOR_SIZE")
      return dictionary.info.variantTypes.colorSize
    if (product.variantType === "CUSTOM")
      return dictionary.info.variantTypes.custom
    return dictionary.info.variantTypes.standard
  }

  const specialPrice = product.specialSellerPrice ?? null
  const basePrice = product.baseSellingPrice ?? product.sellerCost
  const oldPrice = product.oldPrice ?? null
  const ratingValueTemplate = dictionary.info?.ratingValue
  const ratingNotSetTemplate = dictionary.info?.ratingNotSet
  const ratingLabel = (() => {
    if (product.ratingStars > 0) {
      if (
        typeof ratingValueTemplate === "string" &&
        ratingValueTemplate.length > 0
      ) {
        return ratingValueTemplate.replace(
          "{rating}",
          product.ratingStars.toString()
        )
      }
      return `${product.ratingStars}/5`
    }
    return ratingNotSetTemplate ?? ""
  })()

  const allWarehousesLabel = dictionary.scope.allWarehouses
  const warehousePrefix = dictionary.scope.warehousePrefix
  const selectorLabel = dictionary.scope.selectorLabel
  const scopeLabel = product.selectedWarehouseId
    ? `${warehousePrefix}: ${product.selectedWarehouseName ?? "Selected"}`
    : allWarehousesLabel

  return (
    <div className="space-y-4">
      {/* Pricing Card - Mobile First */}
      <Card
        className={cn(
          "bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20",
          styles.pricingCard,
          "product-info-card"
        )}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <DynamicIcon name="DollarSign" className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-muted-foreground">
                {dictionary.pricing.yourCost}
              </span>
            </div>
            <div className="text-right">
              <div className="text-xl font-bold text-primary">
                {formatCurrency(product.sellerCost, locale)}
              </div>
              <div className="text-xs text-muted-foreground">
                {dictionary.pricing.perUnit}
              </div>
            </div>
          </div>

          <div className="space-y-1 text-xs">
            {specialPrice !== null && (
              <div className="flex items-center justify-between text-emerald-600 bg-emerald-500/10 border border-emerald-200 rounded-md px-2 py-1">
                <span className="font-medium">
                  {dictionary.pricing.specialPriceLabel}
                </span>
                <span className="font-semibold">
                  {formatCurrency(specialPrice, locale)}
                </span>
              </div>
            )}
            <div
              className={`flex items-center justify-between ${specialPrice !== null ? "text-muted-foreground line-through" : "text-muted-foreground"}`}
            >
              <span>{dictionary.pricing.basePriceLabel}</span>
              <span>{formatCurrency(basePrice, locale)}</span>
            </div>
            {oldPrice !== null && (
              <div className="flex items-center justify-between text-muted-foreground line-through">
                <span>{dictionary.pricing.oldPriceLabel}</span>
                <span>{formatCurrency(oldPrice, locale)}</span>
              </div>
            )}
          </div>

          {specialPrice !== null && dictionary.pricing.specialPriceHelper && (
            <p className="text-xs text-emerald-600">
              {dictionary.pricing.specialPriceHelper}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Product Variants - Right after cost */}
      {product.variantType !== "NONE" && product.variants.length > 0 && (
        <ProductVariants
          product={product}
          dictionary={dictionary.variants}
          locale={locale}
          scopeLabel={scopeLabel}
          allWarehousesLabel={allWarehousesLabel}
          warehousePrefix={warehousePrefix}
          selectorLabel={selectorLabel}
        />
      )}

      {/* Product Essentials - Clean & Minimal */}
      <Card className="product-info-card">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 mb-3">
            <DynamicIcon
              name="Info"
              className="h-4 w-4 text-muted-foreground"
            />
            <h3 className="text-sm font-medium">{dictionary.info.title}</h3>
          </div>

          <div className="space-y-3">
            {/* Product Code */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">
                {dictionary.info.code}
              </span>
              <Badge
                variant="outline"
                className={cn("font-mono text-xs px-2 py-1", styles.infoBadge)}
              >
                {product.code}
              </Badge>
            </div>

            <Separator />

            {/* Category */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">
                {dictionary.info.category}
              </span>
              <Badge
                variant="secondary"
                className={cn("text-xs px-2 py-1", styles.infoBadge)}
              >
                {product.category.name}
              </Badge>
            </div>

            <Separator />

            {/* Variants Info - Only if exists */}
            {product.variantType !== "NONE" && product.variants.length > 0 && (
              <>
                <div className="flex items-center justify-between py-1">
                  <span className="text-sm text-muted-foreground">
                    {dictionary.info.variants}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn("text-xs px-2 py-1", styles.infoBadge)}
                    >
                      {product.variants.length}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn("text-xs px-2 py-1", styles.infoBadge)}
                    >
                      {getVariantTypeLabel()}
                    </Badge>
                  </div>
                </div>
                <Separator />
              </>
            )}

            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">
                {dictionary.info.rating}
              </span>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star
                      key={index}
                      className={`h-3 w-3 ${index < product.ratingStars ? "text-amber-500 fill-amber-500" : "text-muted-foreground"}`}
                      fill={
                        index < product.ratingStars ? "currentColor" : "none"
                      }
                      strokeWidth={index < product.ratingStars ? 1.5 : 1}
                    />
                  ))}
                </div>
                <Badge
                  variant="outline"
                  className={cn("text-xs px-2 py-1", styles.infoBadge)}
                >
                  {ratingLabel}
                </Badge>
              </div>
            </div>

            <Separator />

            {/* Stock Status - Minimal */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">
                {dictionary.info.stockStatus}
              </span>
              <div className="flex items-center gap-2">
                <div
                  className={cn(
                    `h-2 w-2 rounded-full ${
                      product.availableStock === 0
                        ? "bg-red-500"
                        : product.availableStock <= 5
                          ? "bg-orange-500"
                          : product.availableStock <= 20
                            ? "bg-blue-500"
                            : "bg-green-500"
                    }`,
                    styles.statusIndicator
                  )}
                />
                <span className="text-sm font-medium">
                  {getStockLevelLabel()}
                </span>
                <Badge
                  variant="outline"
                  className={cn("text-xs px-2 py-1", styles.infoBadge)}
                >
                  {product.availableStock}/{product.totalStock}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {scopeLabel}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rich Description - Only if exists */}
      {product.description && product.description.trim() && (
        <Card className="product-info-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <DynamicIcon
                name="FileText"
                className="h-4 w-4 text-muted-foreground"
              />
              <h3 className="text-sm font-medium">
                {dictionary.description.title}
              </h3>
            </div>

            <div
              className={cn(
                "bg-muted/30 rounded-lg p-3 border-l-4 border-primary/30",
                styles.richContent
              )}
            >
              {/* Check if description contains HTML tags (rich text) */}
              {product.description.includes("<") ||
              product.description.includes(">") ? (
                <RichTextRenderer content={product.description} />
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {product.description}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Stats - Mobile Optimized */}
      <Card className="product-info-card">
        <CardContent className="p-4">
          <p className="mb-3 text-xs text-muted-foreground">{scopeLabel}</p>
          <div className={cn("grid grid-cols-2 gap-4", styles.statsGrid)}>
            <div className={cn("text-center", styles.statsItem)}>
              <div className="text-lg font-semibold text-primary">
                {product.totalStock}
              </div>
              <div className="text-xs text-muted-foreground">
                {dictionary.quickStats.totalUnits}
              </div>
            </div>
            <div className={cn("text-center", styles.statsItem)}>
              <div className="text-lg font-semibold text-green-600">
                {product.availableStock}
              </div>
              <div className="text-xs text-muted-foreground">
                {dictionary.quickStats.available}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <ProductFeedback
        productId={product.id}
        dictionary={dictionary.feedback}
        initialState={product.feedback}
      />
    </div>
  )
}
