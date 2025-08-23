"use client"

import * as React from "react"
import { useState } from "react"
import { Loader2, Package2, TrendingUp, AlertTriangle } from "lucide-react"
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

import { getProductStockDetails } from "../_lib/queries"
import type { ProductVariantStock } from "../types"
import { StockHistoryDialog } from "./stock-history-dialog"

interface ProductStockDialogProps {
  productId: number
  isOpen: boolean
  onClose: () => void
}

export function ProductStockDialog({ productId, isOpen, onClose }: ProductStockDialogProps) {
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
      setError(err instanceof Error ? err.message : "Failed to load product data")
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
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num)
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="min-w-7xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package2 className="h-5 w-5" />
              {productData ? `${productData.product.name} - Main Stock Details` : "Loading..."}
            </DialogTitle>
            <DialogDescription>
              {productData ? `View and manage stock for ${productData.product.code}` : "Loading product information..."}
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
                        <div className="flex-1 space-y-2">
                          <div>
                            <h3 className="text-lg font-semibold">{productData.product.name}</h3>
                            <p className="text-sm text-muted-foreground">{productData.product.code}</p>
                          </div>
                          
                          <div className="flex items-center gap-4 text-sm">
                            <Badge variant="outline">{productData.product.categoryName}</Badge>
                            <span className="text-muted-foreground">
                              Buy Price: {formatCurrency(productData.product.buyPrice)}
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
                          {formatNumber(productData.mainStock.totalQuantity)}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          In main stock
                        </p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium">Available</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-green-600">
                          {formatNumber(productData.mainStock.availableQuantity)}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Ready for transfer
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
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-2 text-orange-600">
                          <AlertTriangle className="h-5 w-5" />
                          <span className="font-medium">
                            {formatNumber(productData.mainStock.totalReserved)} items reserved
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
                          {productData.variants.length} variants
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {productData.variants.length === 0 ? (
                        <div className="text-center py-8">
                          <Package2 className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                          <div className="text-lg font-medium mb-2">No Variants Found</div>
                          <div className="text-muted-foreground">
                            This product doesn&apos;t have any variants configured.
                          </div>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          {(() => {
                            // Group variants by color for matrix display
                            const variantsByColor = productData.variants.reduce((acc: any, variant: ProductVariantStock) => {
                              // Use actual color name from the variant data, fallback to parsing name
                              const colorName = variant.color?.name || 
                                               (variant.variantName.includes(' - ') ? 
                                                variant.variantName.split(' - ')[0] : 
                                                "Standard")
                              
                              if (!acc[colorName]) {
                                acc[colorName] = []
                              }
                              acc[colorName].push(variant)
                              return acc
                            }, {})

                            // Get all unique sizes from variant data
                            const allSizes: string[] = Array.from(
                              new Set<string>(
                                productData.variants
                                  .map((v: ProductVariantStock) => {
                                    // Use actual size name from variant data, fallback to parsing name
                                    return v.size?.name || 
                                           (v.variantName.includes(' - ') ? 
                                            v.variantName.split(' - ')[1] : 
                                            'Standard')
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
                                    // Get the color hex from the first variant in this color group
                                    const firstVariant = variants[0]
                                    const colorHex = firstVariant?.color?.hexCode || '#CCCCCC'
                                    
                                    return (
                                      <TableRow key={colorName}>
                                        <TableCell className="font-medium">
                                          <div className="flex items-center gap-2 sm:gap-3">
                                            <div 
                                              className="w-4 h-4 sm:w-6 sm:h-6 rounded-full border border-border flex-shrink-0"
                                              style={{ backgroundColor: colorHex }}
                                            />
                                            <span className="text-xs sm:text-sm truncate">{colorName}</span>
                                          </div>
                                        </TableCell>

                                        {allSizes.map((size: string) => {
                                          const variant = variants.find(
                                            (v: ProductVariantStock) => {
                                              // Use actual size name from variant data, fallback to parsing name
                                              const variantSize = v.size?.name || 
                                                                 (v.variantName.includes(' - ') ? 
                                                                  v.variantName.split(' - ')[1] : 
                                                                  'Standard')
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
          </ScrollArea>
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
