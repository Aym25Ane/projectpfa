"use client"

import Image from "next/image"
import {
  AlertTriangle,
  CheckCircle,
  Eye,
  Package,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { SellerInventoryProduct } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface InventoryProductCardProps {
  product: SellerInventoryProduct
  onViewDetails?: (productId: number) => void
  dictionary: SellerDashboardDictionary["inventory"]["productCard"]
  locale: LocaleType
}

export function InventoryProductCard({
  product,
  onViewDetails,
  dictionary,
  locale,
}: InventoryProductCardProps) {
  const totalQuantity = product.totalQuantity ?? 0
  const availableQuantity = product.availableQuantity ?? 0
  const reservedQuantity = product.reservedQuantity ?? 0
  const stockPercentage =
    totalQuantity > 0
      ? Math.round((availableQuantity / totalQuantity) * 100)
      : 0

  const priceLabels = {
    yourPrice: dictionary.priceLabels?.yourPrice ?? dictionary.unitPrice ?? "",
    basePrice: dictionary.priceLabels?.basePrice ?? dictionary.unitPrice ?? "",
    oldPrice: dictionary.priceLabels?.oldPrice ?? "",
  }

  const ratingStars = Math.max(0, Math.min(5, product.ratingStars ?? 0))
  const hasRating = ratingStars > 0
  const ratingLabel = hasRating
    ? (dictionary.rating?.label ?? "").replace(
        "{rating}",
        ratingStars.toString()
      )
    : (dictionary.rating?.noRating ?? "")

  const hasSpecialPrice =
    product.specialSellerPrice !== null &&
    product.specialSellerPrice !== undefined
  const specialPriceBadge = dictionary.specialPriceBadge ?? ""
  const finalPrice = product.sellingPrice
  const basePrice = product.baseSellingPrice ?? product.sellingPrice
  const oldPrice = product.oldPrice ?? null
  const showBaseComparison = hasSpecialPrice && basePrice !== finalPrice
  const showOldPrice = oldPrice !== null && oldPrice !== finalPrice
  const viewDetailsLabel = dictionary.viewDetails ?? ""

  const variantText =
    product.variantCount === 1
      ? dictionary.variantsCount.singular.replace(
          "{count}",
          product.variantCount.toString()
        )
      : dictionary.variantsCount.plural.replace(
          "{count}",
          product.variantCount.toString()
        )

  const computeStockStatus = () => {
    if (totalQuantity === 0 || availableQuantity === 0) {
      return {
        label: dictionary.stockStatus.outOfStock,
        icon: XCircle,
        badgeClass: "bg-rose-500/90 text-rose-50",
      }
    }

    if (stockPercentage <= 20) {
      return {
        label: dictionary.stockStatus.criticalStock,
        icon: AlertTriangle,
        badgeClass: "bg-amber-500/90 text-amber-50",
      }
    }

    if (stockPercentage <= 50) {
      return {
        label: dictionary.stockStatus.lowStock,
        icon: AlertTriangle,
        badgeClass: "bg-yellow-400/85 text-yellow-950",
      }
    }

    return {
      label: dictionary.stockStatus.inStock,
      icon: CheckCircle,
      badgeClass: "bg-emerald-500/85 text-emerald-50",
    }
  }

  const stockStatus = computeStockStatus()
  const StockStatusIcon = stockStatus.icon

  return (
    <Card className="relative flex h-full flex-col overflow-hidden border border-border/60 bg-card shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 400px"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Package className="h-10 w-10" />
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-4 py-3 text-xs font-medium backdrop-blur-sm">
          <span
            className={`flex items-center gap-1 rounded-full px-3 py-1 shadow-sm ${stockStatus.badgeClass}`}
          >
            <StockStatusIcon className="h-3.5 w-3.5" />
            {stockStatus.label}
          </span>
          <span className="flex items-center gap-1 rounded-full bg-background/70 px-3 py-1 text-muted-foreground">
            <Package className="h-3.5 w-3.5" />
            {availableQuantity.toLocaleString(locale)} /{" "}
            {totalQuantity.toLocaleString(locale)}
          </span>
        </div>

        {hasSpecialPrice && (
          <span className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-primary/85 px-3 py-1 text-xs font-medium text-primary-foreground shadow">
            <Sparkles className="h-3.5 w-3.5" />
            {specialPriceBadge}
          </span>
        )}

        {(hasRating || ratingLabel) && (
          <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-background/80 px-3 py-1 text-xs font-medium text-amber-600 shadow backdrop-blur">
            <Star className="h-3.5 w-3.5 fill-current" />
            {hasRating ? `${ratingStars}/5` : ratingLabel}
          </span>
        )}
      </div>

      <CardContent className="flex flex-1 flex-col gap-4 p-5">
        <div className="space-y-3">
          <div className="flex flex-col gap-2">
            <h3
              className="text-base font-semibold leading-tight text-foreground line-clamp-2"
              title={product.name}
            >
              {product.name}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="font-mono">
                #{product.code}
              </Badge>
              <Badge variant="secondary">{product.categoryName}</Badge>
              <Badge variant="outline">{variantText}</Badge>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/80 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {hasSpecialPrice
                  ? priceLabels.yourPrice
                  : priceLabels.basePrice}
              </span>
              <span className="text-2xl font-semibold text-foreground">
                {formatCurrency(finalPrice, locale)}
              </span>
            </div>

            {hasSpecialPrice && specialPriceBadge && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-600">
                <Sparkles className="h-3.5 w-3.5" />
                {specialPriceBadge}
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-baseline gap-3 text-sm text-muted-foreground">
            {showBaseComparison && (
              <span className="line-through" aria-label={priceLabels.basePrice}>
                {formatCurrency(basePrice, locale)}
              </span>
            )}
            {showOldPrice && (
              <span className="line-through" aria-label={priceLabels.oldPrice}>
                {formatCurrency(oldPrice, locale)}
              </span>
            )}
          </div>
        </div>

        {reservedQuantity > 0 && dictionary.unitsReserved && (
          <Badge
            variant="outline"
            className="self-start text-xs font-medium text-muted-foreground"
          >
            {dictionary.unitsReserved.replace(
              "{count}",
              reservedQuantity.toLocaleString(locale)
            )}
          </Badge>
        )}

        {onViewDetails && (
          <div className="mt-auto pt-2">
            <Button
              onClick={() => onViewDetails(product.id)}
              variant="outline"
              className="w-full gap-2"
            >
              <Eye className="h-4 w-4" />
              {viewDetailsLabel}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
