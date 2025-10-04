"use client"

import * as React from "react"
import { useState } from "react"
import Image from "next/image"
import { AlertTriangle, Loader2, Package2, TrendingUp } from "lucide-react"

import type { ProductVariantStock } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getProductStockDetails } from "../_lib/queries"
import { StockHistoryDialog } from "./stock-history-dialog"

const DEFAULT_ATTRIBUTE_LABEL = "Standard"

function parseVariantNameSegment(
  variantName: string | undefined,
  segmentIndex: number
) {
  if (!variantName) {
    return DEFAULT_ATTRIBUTE_LABEL
  }

  const segments = variantName
    .split(" - ")
    .map((segment) => segment.trim())
    .filter(Boolean)

  if (segments.length === 0) {
    return DEFAULT_ATTRIBUTE_LABEL
  }

  const boundedIndex = Math.min(segmentIndex, segments.length - 1)
  const value = segments[boundedIndex]

  return value || DEFAULT_ATTRIBUTE_LABEL
}

function resolveVariantColorName(variant: ProductVariantStock) {
  return (
    variant.color?.name?.trim() ||
    parseVariantNameSegment(variant.variantName, 0)
  )
}

function resolveVariantSizeName(variant: ProductVariantStock) {
  return (
    variant.size?.name?.trim() ||
    parseVariantNameSegment(variant.variantName, 1)
  )
}

function resolveVariantColorHex(variant: ProductVariantStock) {
  return variant.color?.hexCode || "#CCCCCC"
}

interface ProductStockDialogProps {
  productId: number
  isOpen: boolean
  onClose: () => void
}

export function ProductStockDialog({
  productId,
  isOpen,
  onClose,
}: ProductStockDialogProps) {
  const [productData, setProductData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showHistoryDialog, setShowHistoryDialog] = useState(false)

  const fetchProductData = React.useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const data = await getProductStockDetails({ productId })
      setProductData(data)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load product data"
      )
    } finally {
      setLoading(false)
    }
  }, [productId])

  // Fetch product data when dialog opens
  React.useEffect(() => {
    if (isOpen && productId) {
      fetchProductData()
    }
  }, [isOpen, productId, fetchProductData])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(num)
  }

  const variantMatrix = React.useMemo(() => {
    const variants: ProductVariantStock[] = productData?.variants ?? []

    if (variants.length === 0) {
      return {
        hasVariants: false,
        totalVariants: 0,
        allSizes: [] as string[],
        variantsByColor: new Map<
          string,
          {
            sample: ProductVariantStock
            bySize: Map<string, ProductVariantStock>
          }
        >(),
      }
    }

    const sizeOrder = new Set<string>()
    const colorMatrix = new Map<
      string,
      { sample: ProductVariantStock; bySize: Map<string, ProductVariantStock> }
    >()

    for (const variant of variants) {
      const colorName = resolveVariantColorName(variant)
      const sizeName = resolveVariantSizeName(variant)

      sizeOrder.add(sizeName)

      const colorEntry = colorMatrix.get(colorName)

      if (colorEntry) {
        colorEntry.bySize.set(sizeName, variant)
      } else {
        colorMatrix.set(colorName, {
          sample: variant,
          bySize: new Map([[sizeName, variant]]),
        })
      }
    }

    return {
      hasVariants: true,
      totalVariants: variants.length,
      allSizes: Array.from(sizeOrder),
      variantsByColor: colorMatrix,
    }
  }, [productData?.variants])

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="w-full max-w-[95vw] sm:max-w-5xl lg:max-w-6xl xl:max-w-7xl max-h-[90vh] overflow-hidden p-0">
          <DialogHeader className="px-3 pt-4 sm:px-6 sm:pt-6">
            <DialogTitle className="flex flex-wrap items-center justify-center gap-2 text-center sm:justify-start sm:text-left">
              <Package2 className="h-5 w-5" />
              {productData
                ? `${productData.product.name} - Main Stock Details`
                : "Loading..."}
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-muted-foreground sm:text-left">
              {productData
                ? `View and manage stock for ${productData.product.code}`
                : "Loading product information..."}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[70vh] overflow-y-auto px-2 pb-6 sm:px-6">
            <div className="space-y-6">
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              )}

              {error && (
                <Card className="border-red-200">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-2 text-red-600">
                      <AlertTriangle className="h-5 w-5" />
                      <span>{error}</span>
                    </div>
                    <Button
                      onClick={fetchProductData}
                      variant="outline"
                      size="sm"
                      className="mt-4"
                    >
                      Try Again
                    </Button>
                  </CardContent>
                </Card>
              )}

              {productData && (
                <>
                  {/* Product Header */}
                  <Card>
                    <CardContent className="px-3 pt-6 sm:px-6">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
                        {/* Product Image */}
                        <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0 self-center sm:self-start">
                          {productData.product.image ? (
                            <Image
                              src={productData.product.image}
                              alt={productData.product.name}
                              fill
                              className="object-cover"
                              sizes="96px"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center">
                              <Package2 className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                        </div>

                        {/* Product Info */}
                        <div className="flex-1 space-y-2 text-center sm:text-left">
                          <div>
                            <h3 className="text-lg font-semibold">
                              {productData.product.name}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                              {productData.product.code}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-2 text-sm sm:justify-start sm:gap-4">
                            <Badge
                              variant="outline"
                              className="w-fit text-xs sm:text-sm"
                            >
                              {productData.product.categoryName}
                            </Badge>
                            <span className="text-muted-foreground">
                              Buy Price:{" "}
                              {formatCurrency(productData.product.buyPrice)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Stock Summary */}
                  <div className="grid grid-cols-3 gap-3 sm:gap-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-medium uppercase tracking-wide sm:text-sm">
                          Total Items
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-lg font-bold sm:text-2xl">
                          {formatNumber(productData.mainStock.totalQuantity)}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          In main stock
                        </p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-medium uppercase tracking-wide sm:text-sm">
                          Available
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-lg font-bold text-green-600 sm:text-2xl">
                          {formatNumber(
                            productData.mainStock.availableQuantity
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Ready for transfer
                        </p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide sm:text-sm">
                          <TrendingUp className="h-4 w-4" />
                          Total Value
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-lg font-bold sm:text-2xl">
                          {formatCurrency(productData.mainStock.totalValue)}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Inventory valuation
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {productData.mainStock.totalReserved > 0 && (
                    <Card className="border-orange-200">
                      <CardContent className="px-3 pt-6 sm:px-6">
                        <div className="flex items-center gap-2 text-orange-600">
                          <AlertTriangle className="h-5 w-5" />
                          <span className="font-medium">
                            {formatNumber(productData.mainStock.totalReserved)}{" "}
                            items reserved
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          These items are reserved for pending orders
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {/* Variants Matrix */}
                  <Card>
                    <CardHeader className="space-y-2 px-3 pt-6 sm:flex sm:items-center sm:justify-between sm:space-y-0 sm:px-6">
                      <CardTitle className="text-base font-semibold sm:text-lg">
                        Variants Matrix (Color × Size)
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className="w-fit text-xs sm:text-sm"
                      >
                        {variantMatrix.totalVariants} variants
                      </Badge>
                    </CardHeader>
                    <CardContent className="px-3 pb-6 sm:px-6">
                      {!variantMatrix.hasVariants ? (
                        <div className="text-center py-8">
                          <Package2 className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                          <div className="text-lg font-medium mb-2">
                            No Variants Found
                          </div>
                          <div className="text-muted-foreground">
                            This product doesn&apos;t have any variants
                            configured.
                          </div>
                        </div>
                      ) : (
                        <div className="-mx-3 overflow-x-auto px-3 touch-pan-x sm:mx-0 sm:px-0">
                          <div className="min-w-max">
                            <Table className="min-w-full border-collapse">
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-28 whitespace-nowrap bg-background text-center text-xs font-semibold sm:sticky sm:left-0 sm:z-20 sm:w-36 sm:text-sm">
                                    Color / Size
                                  </TableHead>
                                  {variantMatrix.allSizes.map((size) => (
                                    <TableHead
                                      key={size}
                                      className="min-w-[80px] whitespace-nowrap text-center text-xs font-semibold sm:min-w-[120px] sm:text-sm"
                                    >
                                      {size}
                                    </TableHead>
                                  ))}
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {Array.from(
                                  variantMatrix.variantsByColor.entries()
                                ).map(([colorName, colorEntry]) => {
                                  const colorHex = resolveVariantColorHex(
                                    colorEntry.sample
                                  )

                                  return (
                                    <TableRow key={colorName}>
                                      <TableCell className="bg-background align-top font-medium sm:sticky sm:left-0 sm:z-10">
                                        <div className="flex flex-col items-center gap-2 sm:gap-3">
                                          <span
                                            className="h-8 w-8 flex-shrink-0 rounded-full border border-border sm:h-10 sm:w-10"
                                            style={{
                                              backgroundColor: colorHex,
                                            }}
                                          />
                                          <span className="text-center text-[11px] font-medium sm:text-sm">
                                            {colorName}
                                          </span>
                                        </div>
                                      </TableCell>

                                      {variantMatrix.allSizes.map((size) => {
                                        const variant =
                                          colorEntry.bySize.get(size)

                                        if (!variant) {
                                          return (
                                            <TableCell
                                              key={size}
                                              className="p-2 text-center align-top sm:p-3"
                                            >
                                              <span className="text-xs text-muted-foreground sm:text-sm">
                                                —
                                              </span>
                                            </TableCell>
                                          )
                                        }

                                        const hasReserved =
                                          variant.reservedQuantity > 0
                                        const hasAvailability =
                                          variant.availableQuantity > 0

                                        return (
                                          <TableCell
                                            key={size}
                                            className="p-2 text-center align-top sm:p-3"
                                          >
                                            <div className="flex flex-col items-center gap-1">
                                              <Badge
                                                variant={
                                                  hasAvailability
                                                    ? "default"
                                                    : "secondary"
                                                }
                                                className="px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide sm:text-xs"
                                              >
                                                Qty:{" "}
                                                {formatNumber(variant.quantity)}
                                              </Badge>
                                              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted-foreground sm:text-xs">
                                                <span>
                                                  Avail:{" "}
                                                  {formatNumber(
                                                    variant.availableQuantity
                                                  )}
                                                </span>
                                                {hasReserved && (
                                                  <span>
                                                    Res:{" "}
                                                    {formatNumber(
                                                      variant.reservedQuantity
                                                    )}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </TableCell>
                                        )
                                      })}
                                    </TableRow>
                                  )
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Quick Actions */}
                  <Card>
                    <CardHeader className="px-3 pt-6 sm:px-6">
                      <CardTitle>Quick Actions</CardTitle>
                    </CardHeader>
                    <CardContent className="px-3 pb-6 sm:px-6">
                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="outline"
                          onClick={() => setShowHistoryDialog(true)}
                        >
                          <Package2 className="mr-2 h-4 w-4" />
                          View Stock History
                        </Button>

                        <Button variant="outline" disabled>
                          <TrendingUp className="mr-2 h-4 w-4" />
                          Adjust Stock
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stock History Dialog */}
      {showHistoryDialog && (
        <StockHistoryDialog
          productId={productId}
          isOpen={showHistoryDialog}
          onClose={() => setShowHistoryDialog(false)}
        />
      )}
    </>
  )
}
