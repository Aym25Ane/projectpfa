"use client"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Package,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Eye,
  Plus,
  DollarSign,
  BarChart3,
  Clock,
} from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import type { LocaleType, SellerDashboardDictionary } from "@/types"

interface SellerInventoryProduct {
  id: number
  name: string
  code: string
  image?: string
  categoryName: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  variantCount: number
  sellingPrice: number
}

interface InventoryProductCardProps {
  product: SellerInventoryProduct
  onRequestStock: (productId: number) => void
  onViewDetails?: (productId: number) => void
  dictionary: SellerDashboardDictionary["inventory"]["productCard"]
  locale: LocaleType
}

export function InventoryProductCard({ product, onRequestStock, onViewDetails, dictionary, locale }: InventoryProductCardProps) {
  const getStockConfig = () => {
    const stockPercentage = (product.availableQuantity / product.totalQuantity) * 100

    if (product.totalQuantity === 0) {
      return {
        status: "OUT_OF_STOCK",
        color: "text-destructive",
        bgColor: "bg-destructive/5",
        borderColor: "border-destructive/20",
        icon: XCircle,
        label: dictionary.stockStatus.outOfStock,
        percentage: 0,
        textColor: "text-destructive-foreground",
        mutedTextColor: "text-destructive/80",
      }
    }
    if (stockPercentage <= 20) {
      return {
        status: "CRITICAL",
        color: "text-orange-600 dark:text-orange-400",
        bgColor: "bg-orange-50 dark:bg-orange-950/20",
        borderColor: "border-orange-200 dark:border-orange-800",
        icon: AlertTriangle,
        label: dictionary.stockStatus.criticalStock,
        percentage: stockPercentage,
        textColor: "text-orange-900 dark:text-orange-100",
        mutedTextColor: "text-orange-700 dark:text-orange-300",
      }
    }
    if (stockPercentage <= 50) {
      return {
        status: "LOW",
        color: "text-yellow-600 dark:text-yellow-400",
        bgColor: "bg-yellow-50 dark:bg-yellow-950/20",
        borderColor: "border-yellow-200 dark:border-yellow-800",
        icon: TrendingUp,
        label: dictionary.stockStatus.lowStock,
        percentage: stockPercentage,
        textColor: "text-yellow-900 dark:text-yellow-100",
        mutedTextColor: "text-yellow-700 dark:text-yellow-300",
      }
    }
    return {
      status: "HEALTHY",
      color: "text-primary",
      bgColor: "bg-primary/5",
      borderColor: "border-primary/20",
      icon: CheckCircle,
      label: dictionary.stockStatus.inStock,
      percentage: stockPercentage,
      textColor: "text-foreground",
      mutedTextColor: "text-muted-foreground",
    }
  }

  const stockConfig = getStockConfig()
  const StatusIcon = stockConfig.icon

  const variantText = product.variantCount === 1
    ? dictionary.variantsCount.singular.replace("{count}", product.variantCount.toString())
    : dictionary.variantsCount.plural.replace("{count}", product.variantCount.toString())

  return (
    <Card
      className={`group relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-2 ${stockConfig.borderColor} border-2 ${stockConfig.bgColor}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-background/50 via-transparent to-primary/5 pointer-events-none" />

      {/* Status indicator stripe */}
      <div className={`absolute top-0 left-0 right-0 h-1 ${stockConfig.color.replace("text-", "bg-")}`} />

      <CardContent className="relative p-6 space-y-6">
        {/* Header Section */}
        <div className="flex items-start gap-4">
          {/* Product Image */}
          <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-muted/50 flex-shrink-0 group-hover:scale-105 transition-transform duration-300">
            {product.image ? (
              <Image
                src={product.image || "/placeholder.svg"}
                alt={product.name}
                fill
                className="object-cover"
                sizes="80px"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <Package className="h-8 w-8 text-muted-foreground" />
              </div>
            )}
            {/* Quick status overlay */}
            <div className="absolute -top-1 -right-1">
              <div
                className={`w-6 h-6 rounded-full ${stockConfig.bgColor} ${stockConfig.borderColor} border-2 flex items-center justify-center`}
              >
                <StatusIcon className={`h-3 w-3 ${stockConfig.color}`} />
              </div>
            </div>
          </div>

          {/* Product Info */}
          <div className="flex-1 min-w-0">
            <div className="space-y-2 mb-2">
              <h3
                className={`font-bold text-lg ${stockConfig.textColor} group-hover:text-primary transition-colors line-clamp-2`}
                title={product.name}
              >
                {product.name}
              </h3>
              <Badge variant="outline" className="text-xs font-medium max-w-full">
                <span className="truncate">#{product.code}</span>
              </Badge>
            </div>

            <div className="flex items-center gap-2 mb-3">
              <Badge variant="secondary" className="text-xs">
                {product.categoryName}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {variantText}
              </Badge>
            </div>

            {/* Stock Status with Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className={`font-medium ${stockConfig.color} flex items-center gap-1`}>
                  <StatusIcon className="h-3 w-3" />
                  {stockConfig.label}
                </span>
                <span className={stockConfig.mutedTextColor}>
                  {product.availableQuantity.toLocaleString()} / {product.totalQuantity.toLocaleString()}
                </span>
              </div>
              <Progress
                value={stockConfig.percentage}
                className="h-2"
              />
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-card rounded-lg p-3 border border-border/50">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium text-muted-foreground">{dictionary.available}</span>
            </div>
            <p className="text-xl font-bold text-primary">{product.availableQuantity.toLocaleString(locale)}</p>
          </div>

          <div className="bg-card rounded-lg p-3 border border-border/50">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium text-muted-foreground">{dictionary.unitPrice}</span>
            </div>
            <p className="text-xl font-bold text-primary">{formatCurrency(product.sellingPrice, locale)}</p>
          </div>
        </div>

        {/* Reserved Stock Alert */}
        {product.reservedQuantity > 0 && (
          <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-lg p-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-600" />
              <span className="text-sm font-medium text-orange-600">
                {dictionary.unitsReserved.replace("{count}", product.reservedQuantity.toLocaleString(locale))}
              </span>
            </div>
          </div>
        )}


        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          <Button
            onClick={() => onRequestStock(product.id)}
            className="flex-1 h-11 font-semibold shadow-sm hover:shadow-md transition-all duration-200"
            disabled={product.availableQuantity === 0}
          >
            <Plus className="mr-2 h-4 w-4" />
            {product.availableQuantity === 0 ? dictionary.notifyRestock : dictionary.requestStock}
          </Button>

          {onViewDetails && (
            <Button
              onClick={() => onViewDetails(product.id)}
              variant="outline"
              className="h-11 px-4 hover:bg-primary/5 hover:border-primary/30 transition-all duration-200"
            >
              <Eye className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
