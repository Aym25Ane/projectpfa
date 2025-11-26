"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  Eye,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
} from "lucide-react"

import type { ReturnItem, VariantStockDetail } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { getProductVariantsForReturn } from "../_lib/queries"

interface ProductVariantsDialogProps {
  productId: number
  productName: string
  productCode: string
  totalAvailable: number
  onAddToCart: (item: ReturnItem) => void
  trigger?: React.ReactNode
}

export function ProductVariantsDialog({
  productId,
  productName,
  productCode,
  totalAvailable,
  onAddToCart,
  trigger,
}: ProductVariantsDialogProps) {
  const [open, setOpen] = React.useState(false)
  const [variants, setVariants] = React.useState<VariantStockDetail[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selectedVariants, setSelectedVariants] = React.useState<
    Map<number, { quantity: number; reason: string }>
  >(new Map())
  const [searchQuery, setSearchQuery] = React.useState("")

  // Load variants when dialog opens
  const loadVariants = React.useCallback(async () => {
    setLoading(true)
    try {
      const result = await getProductVariantsForReturn(productId)
      if (result.success) {
        setVariants(result.variants || [])
      } else {
        toast.error(result.error || "Failed to load variants")
      }
    } catch (error) {
      console.error("Error loading variants:", error)
      toast.error("Failed to load product variants")
    } finally {
      setLoading(false)
    }
  }, [productId])

  React.useEffect(() => {
    if (open) {
      loadVariants()
    }
  }, [open, loadVariants])

  const updateVariantSelection = (
    variantId: number,
    field: "quantity" | "reason",
    value: string | number
  ) => {
    setSelectedVariants((prev) => {
      const newMap = new Map(prev)
      const current = newMap.get(variantId) || { quantity: 0, reason: "" }

      if (field === "quantity") {
        const numValue = Math.max(0, Number(value))
        const variant = variants.find(
          (v) => v.variantAssignmentId === variantId
        )
        const maxQuantity = variant?.availableQuantity || 0

        if (numValue > maxQuantity) {
          toast.error(`Maximum available quantity is ${maxQuantity}`)
          return prev
        }

        if (numValue === 0) {
          newMap.delete(variantId)
        } else {
          newMap.set(variantId, { ...current, quantity: numValue })
        }
      } else {
        newMap.set(variantId, { ...current, reason: String(value) })
      }

      return newMap
    })
  }

  const addSelectedToCart = () => {
    const itemsToAdd: ReturnItem[] = []

    selectedVariants.forEach((selection, variantId) => {
      const variant = variants.find((v) => v.variantAssignmentId === variantId)
      if (variant && selection.quantity > 0) {
        itemsToAdd.push({
          productId: variant.productId,
          productVariantAssignmentId: variant.variantAssignmentId,
          productName: variant.productName,
          variantName: variant.variantName,
          availableQuantity: variant.availableQuantity,
          quantity: selection.quantity,
          unitPrice: variant.unitPrice,
          totalPrice: selection.quantity * variant.unitPrice,
          reason: selection.reason || undefined,
        })
      }
    })

    if (itemsToAdd.length === 0) {
      toast.error("Please select at least one variant with quantity > 0")
      return
    }

    // Add all items to cart
    itemsToAdd.forEach((item) => onAddToCart(item))

    toast.success(`Added ${itemsToAdd.length} variant(s) to return cart`)

    // Reset and close
    setSelectedVariants(new Map())
    setOpen(false)
  }

  const totalSelectedQuantity = Array.from(selectedVariants.values()).reduce(
    (sum, sel) => sum + sel.quantity,
    0
  )
  const totalSelectedValue = variants.reduce((sum, variant) => {
    const selection = selectedVariants.get(variant.variantAssignmentId)
    return sum + (selection ? selection.quantity * variant.unitPrice : 0)
  }, 0)

  // Filter variants based on search query
  const filteredVariants = React.useMemo(() => {
    if (!searchQuery.trim()) return variants

    const query = searchQuery.toLowerCase()
    return variants.filter(
      (variant) =>
        variant.variantName.toLowerCase().includes(query) ||
        variant.productCode.toLowerCase().includes(query) ||
        (variant.lastPurchaseDate
          ? new Date(variant.lastPurchaseDate)
              .toLocaleDateString()
              .includes(query)
          : false)
    )
  }, [variants, searchQuery])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Eye className="h-4 w-4 mr-2" />
            View Variants
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-4xl w-full gap-0 overflow-hidden p-0">
        <div className="flex h-[80vh] flex-col">
          <DialogHeader className="px-6 pb-4 pt-6">
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              {productName} - Select Variants to Return
            </DialogTitle>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                Product Code: {productCode}
              </span>
              <Badge variant="secondary">
                {totalAvailable} items available
              </Badge>
              {totalSelectedQuantity > 0 && (
                <Badge variant="default">
                  {totalSelectedQuantity} selected • $
                  {totalSelectedValue.toFixed(2)}
                </Badge>
              )}
            </div>
          </DialogHeader>

          <div className="px-6 pb-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search variants by name, product code, or date..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              {searchQuery && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          <ScrollArea className="flex-1 px-6 pb-6">
            {loading ? (
              <div className="flex items-center justify-center p-8">
                <div className="h-6 w-6 animate-spin rounded-full border border-muted border-t-foreground" />
                <span className="ml-2 text-sm">Loading variants...</span>
              </div>
            ) : variants.length === 0 ? (
              <div className="flex items-center justify-center p-8 text-muted-foreground">
                <AlertCircle className="mr-2 h-5 w-5" />
                {searchQuery
                  ? `No variants found matching "${searchQuery}"`
                  : "No variants available for return"}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredVariants.map((variant) => {
                  const selection = selectedVariants.get(
                    variant.variantAssignmentId
                  ) || {
                    quantity: 0,
                    reason: "",
                  }

                  return (
                    <Card
                      key={variant.variantAssignmentId}
                      className="overflow-hidden border-border/60 shadow-sm"
                    >
                      <CardHeader className="flex flex-col gap-4 border-b bg-muted/40 p-6 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1.5">
                          <CardTitle className="text-lg font-semibold">
                            {variant.variantName}
                          </CardTitle>
                          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="outline" className="font-medium">
                              Code: {variant.productCode}
                            </Badge>
                            {variant.lastPurchaseDate && (
                              <span>
                                Last purchase:{" "}
                                {new Date(
                                  variant.lastPurchaseDate
                                ).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end text-right">
                          <span className="text-xs uppercase tracking-wide text-muted-foreground">
                            Unit price
                          </span>
                          <span className="text-xl font-semibold text-foreground">
                            ${variant.unitPrice.toFixed(2)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Available: {variant.availableQuantity}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4 p-6">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label
                              htmlFor={`quantity-${variant.variantAssignmentId}`}
                            >
                              Return Quantity
                            </Label>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  updateVariantSelection(
                                    variant.variantAssignmentId,
                                    "quantity",
                                    Math.max(0, selection.quantity - 1)
                                  )
                                }
                                disabled={selection.quantity <= 0}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                id={`quantity-${variant.variantAssignmentId}`}
                                type="number"
                                min="0"
                                max={variant.availableQuantity}
                                value={selection.quantity}
                                onChange={(e) =>
                                  updateVariantSelection(
                                    variant.variantAssignmentId,
                                    "quantity",
                                    e.target.value
                                  )
                                }
                                className="text-center"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  updateVariantSelection(
                                    variant.variantAssignmentId,
                                    "quantity",
                                    Math.min(
                                      variant.availableQuantity,
                                      selection.quantity + 1
                                    )
                                  )
                                }
                                disabled={
                                  selection.quantity >=
                                  variant.availableQuantity
                                }
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                            {selection.quantity > 0 && (
                              <div className="text-xs text-muted-foreground">
                                Total: $
                                {(
                                  selection.quantity * variant.unitPrice
                                ).toFixed(2)}
                              </div>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label
                              htmlFor={`reason-${variant.variantAssignmentId}`}
                            >
                              Return Reason (Optional)
                            </Label>
                            <Input
                              id={`reason-${variant.variantAssignmentId}`}
                              value={selection.reason}
                              onChange={(e) =>
                                updateVariantSelection(
                                  variant.variantAssignmentId,
                                  "reason",
                                  e.target.value
                                )
                              }
                              placeholder="e.g., damaged, defective, wrong item..."
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </ScrollArea>

          <div className="flex items-center justify-between border-t bg-muted/30 px-6 py-4">
            <div className="text-sm text-muted-foreground">
              {totalSelectedQuantity > 0 ? (
                <div className="space-y-0.5">
                  <p className="font-medium text-foreground">
                    {totalSelectedQuantity} item
                    {totalSelectedQuantity === 1 ? "" : "s"} selected
                  </p>
                  <p>Total value: ${totalSelectedValue.toFixed(2)}</p>
                </div>
              ) : (
                <p>Select one or more variants to continue.</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={addSelectedToCart}
                disabled={totalSelectedQuantity === 0}
                className="min-w-[140px]"
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                Add to cart
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
