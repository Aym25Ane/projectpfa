"use client"

import * as React from "react"
import { useState } from "react"
import Image from "next/image"
import { toast } from "sonner"
import { Package, Search } from "lucide-react"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addManualOrderItemsForEdit } from "../_lib/actions"
import { getWarehouseProductsForEdit } from "../_lib/queries"

interface EditOrderProductGridProps {
  orderId: number
  warehouseId: number
  onAddToCart: (item: any) => void
}

export function EditOrderProductGrid({
  orderId,
  warehouseId,
  onAddToCart,
}: EditOrderProductGridProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [products, setProducts] = useState<any[]>([])
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)

  // Load products
  React.useEffect(() => {
    const loadProducts = async () => {
      setIsLoading(true)
      try {
        const result = await getWarehouseProductsForEdit(
          warehouseId,
          searchTerm,
          currentPage,
          20
        )
        setProducts(result.data)
      } catch (error) {
        console.error("Error loading products:", error)
        toast.error("Failed to load products")
      } finally {
        setIsLoading(false)
      }
    }

    loadProducts()
  }, [warehouseId, searchTerm, currentPage])

  // Handle search
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
  }

  // Handle quantity change
  const handleQuantityChange = (stockId: string, quantity: number) => {
    if (quantity > 0) {
      setSelectedItems((prev) => ({ ...prev, [stockId]: quantity }))
    } else {
      setSelectedItems((prev) => {
        const updated = { ...prev }
        delete updated[stockId]
        return updated
      })
    }
  }

  // Handle adding selected items
  const handleAddSelectedItems = async () => {
    const itemsToAdd = Object.entries(selectedItems)
      .map(([stockId, quantity]) => {
        const product = products.find((p) => p.id.toString() === stockId)
        if (!product) return null

        return {
          productId: product.productVariantAssignment.product.id,
          variantAssignmentId: product.productVariantAssignmentId,
          warehouseStockId: product.id,
          quantity,
          orderId,
        }
      })
      .filter(Boolean) as Array<{
      productId: number
      variantAssignmentId: number
      warehouseStockId: number
      quantity: number
      orderId: number
    }>

    if (itemsToAdd.length === 0) {
      toast.error("Please select items to add")
      return
    }

    setIsAdding(true)
    try {
      const result = await addManualOrderItemsForEdit({
        items: itemsToAdd,
        orderId,
      })

      if (result.success && result.data) {
        result.data.forEach((item: any) => {
          onAddToCart({
            ...item,
            addMethod: "MANUAL",
          })
        })

        setSelectedItems({})
        toast.success(`Added ${result.data.length} items to cart`)
      } else {
        toast.error(result.error || "Failed to add items")
      }
    } catch (error) {
      console.error("Error adding items:", error)
      toast.error("An error occurred while adding items")
    } finally {
      setIsAdding(false)
    }
  }

  const selectedCount = Object.keys(selectedItems).length
  const totalSelectedQuantity = Object.values(selectedItems).reduce(
    (sum, qty) => sum + qty,
    0
  )

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Product Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Search products by name or code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" disabled={isLoading}>
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Selected Items Summary */}
      {selectedCount > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-medium">
                  {selectedCount} products selected
                </span>
                <span className="text-muted-foreground ml-2">
                  ({totalSelectedQuantity} total items)
                </span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setSelectedItems({})}>
                  Clear Selection
                </Button>
                <Button onClick={handleAddSelectedItems} disabled={isAdding}>
                  {isAdding ? "Adding..." : `Add to Cart (${selectedCount})`}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Products Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Available Products
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-32 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No products found</p>
              <p className="text-sm">Try adjusting your search criteria</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((product) => {
                const stockId = product.id.toString()
                const isSelected = stockId in selectedItems
                const selectedQuantity = selectedItems[stockId] || 0
                const availableStock =
                  product.quantity - product.reservedQuantity

                return (
                  <div
                    key={product.id}
                    className={`border rounded-lg p-4 transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border"
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Product Image */}
                      {product.productVariantAssignment.product.images?.[0] && (
                        <Image
                          src={
                            product.productVariantAssignment.product.images[0]
                          }
                          alt={product.productVariantAssignment.product.name}
                          className="w-full h-24 object-cover rounded"
                        />
                      )}

                      {/* Product Info */}
                      <div>
                        <h3 className="font-medium text-sm line-clamp-2">
                          {product.productVariantAssignment.product.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {product.productVariantAssignment.product.code}
                        </p>
                        {product.productVariantAssignment.productVariant && (
                          <Badge variant="outline" className="text-xs mt-1">
                            {
                              product.productVariantAssignment.productVariant
                                .name
                            }
                          </Badge>
                        )}
                      </div>

                      {/* Price and Stock */}
                      <div className="space-y-1">
                        <p className="font-medium text-sm">
                          {formatPrice(
                            product.productVariantAssignment.product
                              .sellingPrice
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Stock: {availableStock} available
                        </p>
                      </div>

                      {/* Selection */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                handleQuantityChange(stockId, 1)
                              } else {
                                handleQuantityChange(stockId, 0)
                              }
                            }}
                          />
                          <Label className="text-xs">Select</Label>
                        </div>

                        {isSelected && (
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Qty:</Label>
                            <Input
                              type="number"
                              min={1}
                              max={availableStock}
                              value={selectedQuantity}
                              onChange={(e) =>
                                handleQuantityChange(
                                  stockId,
                                  Math.max(
                                    1,
                                    Math.min(
                                      parseInt(e.target.value) || 1,
                                      availableStock
                                    )
                                  )
                                )
                              }
                              className="w-16 h-8 text-xs"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
