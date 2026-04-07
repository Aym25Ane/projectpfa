"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Package, Plus, RefreshCw } from "lucide-react"

import type { ProductDetailData, VariantsByColor } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { refreshProductData } from "../_lib/actions"

interface ProductVariantsTableProps {
  product: ProductDetailData
}

export function ProductVariantsTable({ product }: ProductVariantsTableProps) {
  const router = useRouter()
  const [isRefreshing, setIsRefreshing] = React.useState(false)

  // Refresh data manually
  const handleRefresh = React.useCallback(async () => {
    if (isRefreshing) return

    setIsRefreshing(true)
    try {
      const result = await refreshProductData(product.id)
      if (result.success) {
        // Use router.refresh() for better UX
        router.refresh()
        toast.success("Stock data refreshed")
      } else {
        toast.error(result.error || "Failed to refresh data")
      }
    } catch (_error) {
      toast.error("Failed to refresh data")
    } finally {
      setIsRefreshing(false)
    }
  }, [product.id, isRefreshing, router])

  // Removed auto-refresh functionality as requested
  // Group variants by color for matrix display
  const variantsByColor: VariantsByColor = React.useMemo(() => {
    return product.productVariantAssignments.reduce((acc, assignment) => {
      const colorName = assignment.productVariant.color?.name || "Unknown"
      if (!acc[colorName]) {
        acc[colorName] = []
      }
      acc[colorName].push(assignment)
      return acc
    }, {} as VariantsByColor)
  }, [product.productVariantAssignments])

  // Get all unique sizes sorted by sortOrder
  const allSizes = React.useMemo(() => {
    const sizesMap = new Map<string, number>()
    product.productVariantAssignments.forEach((assignment) => {
      if (assignment.productVariant.size?.name) {
        sizesMap.set(
          assignment.productVariant.size.name,
          assignment.productVariant.size.sortOrder || 999
        )
      }
    })
    return Array.from(sizesMap.entries())
      .sort(([, orderA], [, orderB]) => orderA - orderB)
      .map(([sizeName]) => sizeName)
  }, [product.productVariantAssignments])

  // Calculate stock totals for each variant
  const getVariantStock = (
    assignment: ProductDetailData["productVariantAssignments"][0]
  ) => {
    let totalStock = 0
    let totalReserved = 0

    // Main stock (now on assignment level)
    if (assignment.mainStock) {
      totalStock += assignment.mainStock.quantity
      totalReserved += assignment.mainStock.reservedQuantity || 0
    }

    // Warehouse stocks (now on assignment level)
    assignment.warehouseStocks.forEach((warehouseStock) => {
      totalStock += warehouseStock.quantity
      totalReserved += warehouseStock.reservedQuantity || 0
    })

    return {
      total: totalStock,
      reserved: totalReserved,
      available: totalStock - totalReserved,
      barcodes: assignment.barcodes.length, // Barcodes are now on assignment level
    }
  }

  if (product.productVariantAssignments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Package className="mr-2 h-5 w-5" />
            Product Variants
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <div className="text-lg font-medium mb-2">No Variants Found</div>
            <div className="text-muted-foreground mb-4">
              This product doesn&apos;t have any variants configured.
            </div>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Variants
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center">
            <Package className="mr-2 h-5 w-5" />
            Variants Matrix (Color × Size)
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`}
            />
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table className="border-collapse min-w-full">
            <TableHeader>
              <TableRow>
                <TableHead className="w-32 sm:w-40 font-bold text-xs sm:text-sm">
                  Color / Size
                </TableHead>
                {allSizes.map((size) => (
                  <TableHead
                    key={size}
                    className="text-center font-bold min-w-[100px] sm:min-w-[120px] text-xs sm:text-sm"
                  >
                    {size}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(variantsByColor).map(
                ([colorName, assignments]) => {
                  const hexCode =
                    assignments[0]?.productVariant.color?.hexCode || "#ccc"

                  return (
                    <TableRow key={colorName}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <div
                            className="w-4 h-4 sm:w-6 sm:h-6 rounded-full border border-border flex-shrink-0"
                            style={{ backgroundColor: hexCode }}
                          />
                          <span className="text-xs sm:text-sm truncate">
                            {colorName}
                          </span>
                        </div>
                      </TableCell>

                      {allSizes.map((size) => {
                        const assignment = assignments.find(
                          (a) => a.productVariant.size?.name === size
                        )

                        if (!assignment) {
                          return (
                            <TableCell
                              key={size}
                              className="text-center p-1 sm:p-2"
                            >
                              <div className="text-muted-foreground text-xs sm:text-sm">
                                —
                              </div>
                            </TableCell>
                          )
                        }

                        const stock = getVariantStock(assignment)

                        return (
                          <TableCell
                            key={size}
                            className="text-center p-1 sm:p-2"
                          >
                            <div className="space-y-1 sm:space-y-2">
                              {/* Stock Information */}
                              <div className="space-y-1">
                                <Badge
                                  variant={
                                    stock.available > 0
                                      ? "default"
                                      : "secondary"
                                  }
                                  className="text-xs"
                                >
                                  {stock.total}
                                </Badge>
                                {stock.reserved > 0 && (
                                  <Badge variant="outline" className="text-xs">
                                    R: {stock.reserved}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  )
                }
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
