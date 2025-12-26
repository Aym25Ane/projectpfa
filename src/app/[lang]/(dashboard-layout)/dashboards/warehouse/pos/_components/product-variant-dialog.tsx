"use client"

import * as React from "react"
import Image from "next/image"
import { Loader2, Package, Plus, ShoppingCart } from "lucide-react"

import type { POSPriceMode, POSProduct } from "../types"

import { formatCurrency } from "@/lib/utils"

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
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type VariantAssignment = POSProduct["productVariantAssignments"][number]
type VariantColor = VariantAssignment["productVariant"]["color"]

const DEFAULT_COLOR_HEX = "#CCCCCC"
const fallbackColorHexMap: Record<string, string> = {
  noir: "#000000",
  vert: "#008000",
  bleu: "#0000FF",
  blue: "#0000FF",
  red: "#FF0000",
  green: "#008000",
  black: "#000000",
  white: "#FFFFFF",
  yellow: "#FFFF00",
  purple: "#800080",
  orange: "#FFA500",
  pink: "#FFC0CB",
  standard: DEFAULT_COLOR_HEX,
}

const normalizeHex = (hex: string) => {
  const trimmed = hex.trim()
  if (!trimmed) {
    return DEFAULT_COLOR_HEX
  }
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`
}

const resolveColorHex = (color?: VariantColor | null) => {
  const normalizedHex = color?.hexCode?.trim()
  if (normalizedHex) {
    return normalizeHex(normalizedHex)
  }

  const colorName = color?.name?.toLowerCase()
  if (colorName && fallbackColorHexMap[colorName]) {
    return fallbackColorHexMap[colorName]
  }

  return DEFAULT_COLOR_HEX
}

interface ProductVariantDialogProps {
  product: POSProduct
  isOpen: boolean
  onClose: () => void
  onVariantSelect: (variantAssignmentId: number, quantity: number) => void
  priceMode: POSPriceMode
}

export function ProductVariantDialog({
  product,
  isOpen,
  onClose,
  onVariantSelect,
  priceMode,
}: ProductVariantDialogProps) {
  const [, setSelectedVariantId] = React.useState<number | null>(null)
  const [, setQuantities] = React.useState<Record<number, number>>({})
  const [addingVariants, setAddingVariants] = React.useState<Set<number>>(
    new Set()
  )

  // Reset state when dialog opens
  React.useEffect(() => {
    if (isOpen) {
      setSelectedVariantId(null)
      setQuantities({})
      setAddingVariants(new Set())
    }
  }, [isOpen])

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const primaryPrice =
    priceMode === "bulk" ? product.sellingPrice : product.posPrice
  const priceLabel = priceMode === "bulk" ? "Bulk price" : "Customer price"

  // Get available variants with stock
  const availableVariants = product.productVariantAssignments.filter(
    (assignment) =>
      assignment.isActive &&
      assignment.warehouseStocks.some(
        (stock) => stock.quantity - stock.reservedQuantity > 0
      )
  )

  const sizeOrderMap = new Map<string, number>()
  availableVariants.forEach((assignment) => {
    const sizeName = assignment.productVariant.size?.name ?? "Standard"
    const sortOrder =
      assignment.productVariant.size?.sortOrder ?? Number.MAX_SAFE_INTEGER
    const existingOrder = sizeOrderMap.get(sizeName)
    if (existingOrder === undefined || sortOrder < existingOrder) {
      sizeOrderMap.set(sizeName, sortOrder)
    }
  })

  const sizeEntries = Array.from(sizeOrderMap.entries()).map(
    ([name, sortOrder]) => ({ name, sortOrder })
  )

  const allSizes = (
    sizeEntries.length
      ? sizeEntries
      : [{ name: "Standard", sortOrder: Number.MAX_SAFE_INTEGER }]
  )
    .sort((a, b) => {
      if (a.sortOrder === b.sortOrder) {
        return a.name.localeCompare(b.name)
      }
      return a.sortOrder - b.sortOrder
    })
    .map((entry) => entry.name)

  const colorGroups = Object.values(
    availableVariants.reduce<
      Record<
        string,
        { colorName: string; colorHex: string; variants: VariantAssignment[] }
      >
    >((acc, assignment) => {
      const color = assignment.productVariant.color
      const colorName = color?.name || "Standard"
      const colorKey = color?.id?.toString() ?? colorName.toLowerCase()

      if (!acc[colorKey]) {
        acc[colorKey] = {
          colorName,
          colorHex: resolveColorHex(color),
          variants: [],
        }
      }

      acc[colorKey].variants.push(assignment)
      return acc
    }, {})
  ).sort((a, b) => a.colorName.localeCompare(b.colorName))

  const handleAddVariant = async (variant: VariantAssignment, quantity = 1) => {
    // Prevent multiple simultaneous calls for the same variant
    if (addingVariants.has(variant.id)) {
      return
    }

    const availableStock = variant.warehouseStocks.reduce(
      (total: number, stock: any) =>
        total + (stock.quantity - stock.reservedQuantity),
      0
    )

    if (quantity > availableStock) {
      return
    }

    // Add to loading set
    setAddingVariants((prev) => new Set(prev).add(variant.id))

    try {
      onVariantSelect(variant.id, quantity)
      onClose()
    } catch (error) {
      console.error("Failed to add product:", error)
    } finally {
      // Remove from loading set
      setAddingVariants((prev) => {
        const newSet = new Set(prev)
        newSet.delete(variant.id)
        return newSet
      })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="min-w-7xl max-h-[90vh] p-0 gap-0 w-fit">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-3 text-xl">
            <ShoppingCart className="h-6 w-6" />
            {product.name} - Select Variant
          </DialogTitle>
          <DialogDescription className="text-base">
            Choose a variant of {product.code} to add to your cart
          </DialogDescription>
        </DialogHeader>

        <ScrollArea
          className="flex-1 px-6"
          style={{ maxHeight: "calc(90vh - 140px)" }}
        >
          <div className="space-y-4 py-4">
            {/* Product Header */}
            <Card>
              <CardContent className="p-4">
                <div className="flex gap-4">
                  {/* Product Image */}
                  <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0">
                    {product.images && product.images.length > 0 ? (
                      <Image
                        src={product.images[0] || "/placeholder.svg"}
                        alt={product.name}
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Package className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                  </div>

                  {/* Product Info */}
                  <div className="flex-1 space-y-2 min-w-0">
                    <div>
                      <h3 className="text-lg font-semibold truncate">
                        {product.name}
                      </h3>
                      <p className="text-sm text-muted-foreground font-mono">
                        {product.code}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 text-sm">
                      <Badge variant="outline" className="text-xs px-2 py-1">
                        {product.category.name}
                      </Badge>
                      <span className="text-muted-foreground">
                        {priceLabel}:{" "}
                        <span className="text-primary font-bold text-lg">
                          {formatPrice(primaryPrice)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  <span>Select Variant to Add to Cart</span>
                  <Badge variant="outline" className="text-xs px-2 py-1">
                    {availableVariants.length} variants
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {availableVariants.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <div className="text-lg font-medium mb-2">
                      No Variants Available
                    </div>
                    <div className="text-muted-foreground text-sm">
                      This product doesn&apos;t have any available variants in
                      this warehouse.
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="border-collapse">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-32 font-bold text-sm sticky left-0 bg-background">
                            Color / Size
                          </TableHead>
                          {allSizes.map((size) => (
                            <TableHead
                              key={size}
                              className="text-center font-bold min-w-[140px] text-sm"
                            >
                              {size}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {colorGroups.map((group) => (
                          <TableRow
                            key={`${group.colorName}-${group.colorHex}`}
                          >
                            <TableCell className="font-medium py-3 sticky left-0 bg-background">
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-6 h-6 rounded-full border border-border flex-shrink-0"
                                  style={{ backgroundColor: group.colorHex }}
                                />
                                <span className="text-sm font-medium truncate">
                                  {group.colorName}
                                </span>
                              </div>
                            </TableCell>

                            {allSizes.map((size) => {
                              const variantAssignment = group.variants.find(
                                (variant) =>
                                  (variant.productVariant.size?.name ??
                                    "Standard") === size
                              )

                              if (!variantAssignment) {
                                return (
                                  <TableCell
                                    key={`${group.colorName}-${size}`}
                                    className="text-center py-3"
                                  >
                                    <div className="text-muted-foreground text-sm">
                                      —
                                    </div>
                                  </TableCell>
                                )
                              }

                              const isAdding = addingVariants.has(
                                variantAssignment.id
                              )
                              const availableStock =
                                variantAssignment.warehouseStocks.reduce(
                                  (total, stock) =>
                                    total +
                                    (stock.quantity - stock.reservedQuantity),
                                  0
                                )
                              const reservedStock =
                                variantAssignment.warehouseStocks.reduce(
                                  (total, stock) =>
                                    total + stock.reservedQuantity,
                                  0
                                )

                              return (
                                <TableCell
                                  key={`${group.colorName}-${size}`}
                                  className="text-center py-3"
                                >
                                  <div className="space-y-2">
                                    <div className="space-y-1">
                                      <Badge
                                        variant={
                                          availableStock > 0
                                            ? "default"
                                            : "secondary"
                                        }
                                        className="text-xs px-2 py-0.5"
                                      >
                                        {availableStock} Available
                                      </Badge>
                                      {reservedStock > 0 && (
                                        <Badge
                                          variant="outline"
                                          className="text-xs px-2 py-0.5 block"
                                        >
                                          {reservedStock} Reserved
                                        </Badge>
                                      )}
                                    </div>

                                    <Button
                                      size="lg"
                                      onClick={() =>
                                        handleAddVariant(variantAssignment, 1)
                                      }
                                      disabled={availableStock <= 0 || isAdding}
                                      className="w-full h-12 text-xs font-medium"
                                    >
                                      {isAdding ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : availableStock <= 0 ? (
                                        "Out of Stock"
                                      ) : (
                                        <>
                                          <Plus className="h-3 w-3 mr-1" />
                                          Add
                                        </>
                                      )}
                                    </Button>
                                  </div>
                                </TableCell>
                              )
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
