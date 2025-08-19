"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Package, Plus, Minus, ShoppingCart, AlertCircle, Eye, Search } from "lucide-react"
import { toast } from "sonner"
import { getProductVariantsForReturn } from "../_lib/queries"
import type { ReturnItem } from "../types"

interface ProductVariant {
  id: number
  purchaseId: number
  productName: string
  variantName: string
  originalQuantity: number
  returnedQuantity: number
  availableToReturn: number
  unitPrice: number
  purchaseDate: string
  batchId: number
}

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
  const [variants, setVariants] = React.useState<ProductVariant[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selectedVariants, setSelectedVariants] = React.useState<Map<number, { quantity: number; reason: string }>>(new Map())
  const [searchQuery, setSearchQuery] = React.useState("")

  // Load variants when dialog opens
  React.useEffect(() => {
    if (open && variants.length === 0) {
      loadVariants()
    }
  }, [open])

  const loadVariants = async () => {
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
  }

  const updateVariantSelection = (variantId: number, field: 'quantity' | 'reason', value: string | number) => {
    setSelectedVariants(prev => {
      const newMap = new Map(prev)
      const current = newMap.get(variantId) || { quantity: 0, reason: "" }
      
      if (field === 'quantity') {
        const numValue = Math.max(0, Number(value))
        const variant = variants.find(v => v.id === variantId)
        const maxQuantity = variant?.availableToReturn || 0
        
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
      const variant = variants.find(v => v.id === variantId)
      if (variant && selection.quantity > 0) {
        itemsToAdd.push({
          purchaseId: variant.purchaseId,
          productId,
          productVariantAssignmentId: null, // For manual selection, this might be null or we'd need to get it from purchase
          productName: variant.productName,
          variantName: variant.variantName,
          originalQuantity: variant.originalQuantity,
          returnedQuantity: variant.returnedQuantity,
          availableQuantity: variant.availableToReturn,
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
    itemsToAdd.forEach(item => onAddToCart(item))
    
    toast.success(`Added ${itemsToAdd.length} variant(s) to return cart`)
    
    // Reset and close
    setSelectedVariants(new Map())
    setOpen(false)
  }

  const totalSelectedQuantity = Array.from(selectedVariants.values()).reduce((sum, sel) => sum + sel.quantity, 0)
  const totalSelectedValue = variants.reduce((sum, variant) => {
    const selection = selectedVariants.get(variant.id)
    return sum + (selection ? selection.quantity * variant.unitPrice : 0)
  }, 0)

  // Filter variants based on search query
  const filteredVariants = React.useMemo(() => {
    if (!searchQuery.trim()) return variants
    
    const query = searchQuery.toLowerCase()
    return variants.filter(variant => 
      variant.variantName.toLowerCase().includes(query) ||
      variant.purchaseId.toString().includes(query) ||
      variant.batchId.toString().includes(query) ||
      new Date(variant.purchaseDate).toLocaleDateString().includes(query)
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
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {productName} - Select Variants to Return
          </DialogTitle>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span>Product Code: {productCode}</span>
            <Badge variant="secondary">{totalAvailable} items available</Badge>
            {totalSelectedQuantity > 0 && (
              <Badge variant="default">
                {totalSelectedQuantity} selected (${totalSelectedValue.toFixed(2)})
              </Badge>
            )}
          </div>
        </DialogHeader>

        {/* Search Input */}
        <div className="flex items-center gap-2 pb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search variants by name, purchase ID, batch ID, or date..."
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

        <ScrollArea className="max-h-[60vh]">
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin h-6 w-6 border border-gray-300 border-t-gray-900 rounded-full" />
              <span className="ml-2">Loading variants...</span>
            </div>
          ) : variants.length === 0 ? (
            <div className="flex items-center justify-center p-8 text-muted-foreground">
              <AlertCircle className="h-5 w-5 mr-2" />
              {searchQuery ? `No variants found matching "${searchQuery}"` : "No variants available for return"}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredVariants.map((variant) => {
                const selection = selectedVariants.get(variant.id) || { quantity: 0, reason: "" }
                
                return (
                  <Card key={variant.id} className={`transition-all ${selection.quantity > 0 ? 'ring-2 ring-primary' : ''}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-base">{variant.variantName}</CardTitle>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                            <span>Purchase #{variant.purchaseId}</span>
                            <span>Batch #{variant.batchId}</span>
                            <span>{new Date(variant.purchaseDate).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-semibold">${variant.unitPrice.toFixed(2)}</div>
                          <div className="text-sm text-muted-foreground">per unit</div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <Label className="text-xs text-muted-foreground">Original Quantity</Label>
                          <div className="font-medium">{variant.originalQuantity}</div>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Already Returned</Label>
                          <div className="font-medium">{variant.returnedQuantity}</div>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Available to Return</Label>
                          <div className="font-medium text-green-600">{variant.availableToReturn}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor={`quantity-${variant.id}`}>Return Quantity</Label>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => updateVariantSelection(variant.id, 'quantity', Math.max(0, selection.quantity - 1))}
                              disabled={selection.quantity <= 0}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <Input
                              id={`quantity-${variant.id}`}
                              type="number"
                              min="0"
                              max={variant.availableToReturn}
                              value={selection.quantity}
                              onChange={(e) => updateVariantSelection(variant.id, 'quantity', e.target.value)}
                              className="text-center"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => updateVariantSelection(variant.id, 'quantity', Math.min(variant.availableToReturn, selection.quantity + 1))}
                              disabled={selection.quantity >= variant.availableToReturn}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          {selection.quantity > 0 && (
                            <div className="text-xs text-muted-foreground">
                              Total: ${(selection.quantity * variant.unitPrice).toFixed(2)}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor={`reason-${variant.id}`}>Return Reason (Optional)</Label>
                          <Input
                            id={`reason-${variant.id}`}
                            value={selection.reason}
                            onChange={(e) => updateVariantSelection(variant.id, 'reason', e.target.value)}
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

        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            {totalSelectedQuantity > 0 && (
              <div>
                <div>Selected: {totalSelectedQuantity} items</div>
                <div>Total Value: ${totalSelectedValue.toFixed(2)}</div>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={addSelectedToCart}
              disabled={totalSelectedQuantity === 0}
              className="min-w-[120px]"
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              Add to Cart
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
