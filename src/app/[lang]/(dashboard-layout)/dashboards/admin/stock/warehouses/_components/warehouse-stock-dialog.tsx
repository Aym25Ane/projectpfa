"use client"

import * as React from "react"
import { useState } from "react"
import { Loader2, Package2, TrendingUp, AlertTriangle, Warehouse } from "lucide-react"
import Image from "next/image"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { getWarehouseStockProducts } from "../_lib/queries"
import type { WarehouseStockProduct } from "../types"

interface WarehouseStockDialogProps {
  productId: number
  warehouseId: number
  productData?: WarehouseStockProduct
  isOpen: boolean
  onClose: () => void
}

export function WarehouseStockDialog({ 
  productId, 
  warehouseId, 
  productData: initialProductData, 
  isOpen, 
  onClose 
}: WarehouseStockDialogProps) {
  const [productData, setProductData] = useState<WarehouseStockProduct | null>(initialProductData || null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchProductData = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    
    try {
      const data = await getWarehouseStockProducts({ 
        warehouseId,
        search: '',
        page: '1',
        limit: '1000'
      })
      
      const product = data.products.find(p => p.id === productId)
      if (product) {
        setProductData(product)
      } else {
        setError("Product not found in this warehouse")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load product data")
    } finally {
      setLoading(false)
    }
  }, [warehouseId, productId])

  // If we have initial product data, use it and don't fetch
  React.useEffect(() => {
    if (isOpen && productId) {
      if (initialProductData) {
        setProductData(initialProductData)
        setError(null)
      } else {
        fetchProductData()
      }
    }
  }, [isOpen, productId, initialProductData, fetchProductData])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num)
  }

  // Simple color mapping function
  const getColorFromName = (colorName: string): string => {
    const colorMap: Record<string, string> = {
      'NOIR': '#000000',
      'VERT': '#008000', 
      'Bleu': '#0000FF',
      'Red': '#FF0000',
      'Blue': '#0000FF',
      'Green': '#008000',
      'Black': '#000000',
      'White': '#FFFFFF',
      'Yellow': '#FFFF00',
      'Purple': '#800080',
      'Orange': '#FFA500',
      'Pink': '#FFC0CB',
      'Standard': '#CCCCCC'
    }
    return colorMap[colorName] || '#CCCCCC'
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="min-w-7xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Warehouse className="h-5 w-5" />
            {productData ? `${productData.name} - Warehouse Stock Details` : "Loading..."}
          </DialogTitle>
          <DialogDescription>
            {productData ? `View warehouse stock for ${productData.code}` : "Loading product information..."}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[70vh]">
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
                  <CardContent className="pt-6">
                    <div className="flex gap-6">
                      {/* Product Image */}
                      <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0">
                        {productData.image ? (
                          <Image
                            src={productData.image}
                            alt={productData.name}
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
                      <div className="flex-1 space-y-2">
                        <div>
                          <h3 className="text-lg font-semibold">{productData.name}</h3>
                          <p className="text-sm text-muted-foreground">{productData.code}</p>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm">
                          <Badge variant="outline">{productData.categoryName}</Badge>
                          <span className="text-muted-foreground">
                            Buy Price: {formatCurrency(productData.buyPrice)}
                          </span>
                          <span className="text-muted-foreground">
                            Sell Price: {formatCurrency(productData.sellingPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Stock Summary */}
                <div className="grid gap-4 md:grid-cols-3">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium">Total Items</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {formatNumber(productData.totalQuantity)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        In this warehouse
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium">Available</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-600">
                        {formatNumber(productData.availableQuantity)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Ready for sale
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" />
                        Total Value
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {formatCurrency(productData.totalQuantity * productData.sellingPrice)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Inventory valuation
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {productData.reservedQuantity > 0 && (
                  <Card className="border-orange-200">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-2 text-orange-600">
                        <AlertTriangle className="h-5 w-5" />
                        <span className="font-medium">
                          {formatNumber(productData.reservedQuantity)} items reserved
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
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>Variants Matrix (Color × Size)</span>
                      <Badge variant="outline">
                        {productData.variantCount} variants
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {productData.variants.length === 0 ? (
                      <div className="text-center py-8">
                        <Package2 className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                        <div className="text-lg font-medium mb-2">No Variants Found</div>
                        <div className="text-muted-foreground">
                          This product doesn&apos;t have any variants in this warehouse.
                        </div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        {(() => {
                          // Group variants by color for matrix display
                          const variantsByColor = productData.variants.reduce((acc: any, variant) => {
                            // Use colorName if available, otherwise extract from variant name
                            const colorName = variant.colorName || variant.variantName.split(' - ')[0] || "Standard"
                            
                            if (!acc[colorName]) {
                              acc[colorName] = []
                            }
                            acc[colorName].push(variant)
                            return acc
                          }, {})

                          // Get all unique sizes from variants
                          const allSizes: string[] = Array.from(
                            new Set<string>(
                              productData.variants
                                .map((v) => {
                                  // Use sizeName if available, otherwise extract from variant name
                                  if (v.sizeName) return v.sizeName
                                  const parts = v.variantName.split(' - ')
                                  return parts.length > 1 ? parts[1] : 'Standard'
                                })
                                .filter((s: string): s is string => Boolean(s))
                            )
                          ).sort()

                          return (
                            <Table className="border-collapse min-w-full">
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-32 sm:w-40 font-bold text-xs sm:text-sm">Color / Size</TableHead>
                                  {allSizes.map((size: string) => (
                                    <TableHead key={size} className="text-center font-bold min-w-[100px] sm:min-w-[120px] text-xs sm:text-sm">
                                      {size}
                                    </TableHead>
                                  ))}
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {Object.entries(variantsByColor).map(([colorName, variants]: [string, any]) => {
                                  return (
                                    <TableRow key={colorName}>
                                      <TableCell className="font-medium">
                                        <div className="flex items-center gap-2 sm:gap-3">
                                          <div 
                                            className="w-4 h-4 sm:w-6 sm:h-6 rounded-full border border-border flex-shrink-0"
                                            style={{ backgroundColor: getColorFromName(colorName) }}
                                          />
                                          <span className="text-xs sm:text-sm truncate">{colorName}</span>
                                        </div>
                                      </TableCell>

                                      {allSizes.map((size: string) => {
                                        const variant = variants.find(
                                          (v: any) => {
                                            // Match by sizeName if available, otherwise by variant name
                                            if (v.sizeName) return v.sizeName === size
                                            const parts = v.variantName.split(' - ')
                                            const variantSize = parts.length > 1 ? parts[1] : 'Standard'
                                            return variantSize === size
                                          }
                                        )

                                        if (!variant) {
                                          return (
                                            <TableCell key={size} className="text-center p-1 sm:p-2">
                                              <div className="text-muted-foreground text-xs sm:text-sm">—</div>
                                            </TableCell>
                                          )
                                        }

                                        return (
                                          <TableCell key={size} className="text-center p-1 sm:p-2">
                                            <div className="space-y-1 sm:space-y-2">
                                              {/* Stock Information */}
                                              <div className="space-y-1">
                                                <Badge 
                                                  variant={variant.availableQuantity > 0 ? "default" : "secondary"}
                                                  className="text-xs"
                                                >
                                                  {variant.quantity}
                                                </Badge>
                                                {variant.reservedQuantity > 0 && (
                                                  <Badge variant="outline" className="text-xs">
                                                    R: {variant.reservedQuantity}
                                                  </Badge>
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
                          )
                        })()}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Quick Actions */}
                <Card>
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-3">
                      <Button variant="outline" disabled>
                        <Package2 className="mr-2 h-4 w-4" />
                        Transfer Stock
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
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
