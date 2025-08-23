"use client"

import { useState } from "react"
import { ShoppingCart, AlertTriangle, Loader2, Check } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { ScrollArea } from "@/components/ui/scroll-area"

import type { TransferProduct } from "../types"
import { useTransferCart } from "./transfer-cart-provider"

interface VariantSelection {
  variantAssignmentId: number
  selected: boolean
  quantity: number
}

interface ProductVariantsDialogProps {
  product: TransferProduct
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

export function ProductVariantsDialog({ 
  product, 
  isOpen, 
  onOpenChange 
}: ProductVariantsDialogProps) {
  const { addToCart, isInCart, getCartItem } = useTransferCart()
  const [isLoading, setIsLoading] = useState(false)
  
  // Initialize variant selections
  const [variantSelections, setVariantSelections] = useState<Record<number, VariantSelection>>(() => {
    const selections: Record<number, VariantSelection> = {}
    product.variants.forEach(variant => {
      selections[variant.variantAssignmentId] = {
        variantAssignmentId: variant.variantAssignmentId,
        selected: false,
        quantity: 1
      }
    })
    return selections
  })

  const handleVariantSelectionChange = (variantAssignmentId: number, field: 'selected' | 'quantity', value: boolean | number) => {
    setVariantSelections(prev => ({
      ...prev,
      [variantAssignmentId]: {
        ...prev[variantAssignmentId],
        [field]: value
      }
    }))
  }

  const handleSelectAll = (checked: boolean) => {
    setVariantSelections(prev => {
      const updated = { ...prev }
      Object.keys(updated).forEach(key => {
        updated[parseInt(key)].selected = checked
      })
      return updated
    })
  }

  const [bulkQuantity, setBulkQuantity] = useState(1)
  const handleSetAllQuantities = () => {
    if (bulkQuantity > 0) {
      setVariantSelections(prev => {
        const updated = { ...prev }
        Object.keys(updated).forEach(key => {
          if (updated[parseInt(key)].selected) {
            updated[parseInt(key)].quantity = bulkQuantity
          }
        })
        return updated
      })
    }
  }

  const selectedVariants = Object.values(variantSelections).filter(v => v.selected)
  const totalSelectedQuantity = selectedVariants.reduce((sum, v) => sum + v.quantity, 0)

  const handleAddSelectedToCart = async () => {
    if (selectedVariants.length === 0) return

    setIsLoading(true)
    try {
      for (const selection of selectedVariants) {
        const variant = product.variants.find(v => v.variantAssignmentId === selection.variantAssignmentId)
        if (variant) {
          await addToCart({
            productId: product.id,
            variantAssignmentId: variant.variantAssignmentId,
            productName: product.name,
            productCode: product.code,
            variantName: variant.variantName,
            quantity: selection.quantity,
            availableStock: variant.availableQuantity,
            reservedQuantity: variant.reservedQuantity,
            image: product.image,
            buyPrice: product.buyPrice,
          })
        }
      }
      
      // Reset selections and close dialog
      setVariantSelections(prev => {
        const reset = { ...prev }
        Object.keys(reset).forEach(key => {
          reset[parseInt(key)].selected = false
          reset[parseInt(key)].quantity = 1
        })
        return reset
      })
      onOpenChange(false)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-6xl max-h-[95vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Select Variants - {product.name}</DialogTitle>
          <DialogDescription>
            Choose the variants and quantities you want to transfer from this product.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Bulk Actions */}
          <div className="flex flex-wrap items-center gap-4 p-4 bg-muted rounded-lg">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="select-all"
                checked={selectedVariants.length === product.variants.length}
                onCheckedChange={handleSelectAll}
              />
              <Label htmlFor="select-all" className="text-sm font-medium">
                Select All ({product.variants.length} variants)
              </Label>
            </div>
            {selectedVariants.length > 0 && (
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  value={bulkQuantity}
                  onChange={e => setBulkQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-20 h-8"
                  placeholder="Qty"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSetAllQuantities}
                >
                  Set All Quantities
                </Button>
                <Badge variant="secondary">
                  {selectedVariants.length} selected • {totalSelectedQuantity} total qty
                </Badge>
              </div>
            )}
          </div>

          {/* Variants Table */}
          <ScrollArea className="max-h-[60vh]">
            <div className="rounded-md border overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Select</TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Color</TableHead>
                    <TableHead>Warehouse</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {product.variants.map((variant) => {
                    const selection = variantSelections[variant.variantAssignmentId]
                    const cartItem = getCartItem(variant.variantAssignmentId)
                    const inCart = isInCart(variant.variantAssignmentId)
                    
                    return (
                      <TableRow key={variant.variantAssignmentId}>
                        <TableCell>
                          <Checkbox
                            checked={selection.selected}
                            onCheckedChange={(checked) => 
                              handleVariantSelectionChange(variant.variantAssignmentId, 'selected', checked as boolean)
                            }
                            disabled={inCart}
                          />
                        </TableCell>
                        <TableCell className="font-medium">
                          {variant.variantName}
                        </TableCell>
                        <TableCell>
                          {variant.sizeName && (
                            <Badge variant="outline">{variant.sizeName}</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {variant.colorName && (
                            <Badge variant="outline">{variant.colorHex}{variant.colorName}</Badge>
                          )}
                        </TableCell>
                        <TableCell>-</TableCell>
                        <TableCell>
                          <Badge variant={variant.availableQuantity > 0 ? "default" : "destructive"}>
                            {variant.availableQuantity}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {inCart ? (
                            <Badge variant="secondary" className="gap-1">
                              <ShoppingCart className="w-3 h-3" />
                              In Cart ({cartItem?.quantity})
                            </Badge>
                          ) : (
                            <Input
                              type="number"
                              min={1}
                              max={variant.availableQuantity}
                              value={selection.quantity}
                              onChange={(e) => 
                                handleVariantSelectionChange(
                                  variant.variantAssignmentId, 
                                  'quantity', 
                                  parseInt(e.target.value) || 1
                                )
                              }
                              className="w-20"
                              disabled={!selection.selected}
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          {inCart ? (
                            <Badge variant="secondary" className="gap-1">
                              <Check className="w-3 h-3" />
                              Added
                            </Badge>
                          ) : variant.availableQuantity === 0 ? (
                            <Badge variant="destructive" className="gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Out of Stock
                            </Badge>
                          ) : (
                            <Badge variant="outline">Available</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </ScrollArea>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleAddSelectedToCart}
            disabled={selectedVariants.length === 0 || isLoading}
            className="gap-2"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShoppingCart className="w-4 h-4" />
            )}
            Add {selectedVariants.length > 0 ? `${selectedVariants.length} Variants` : 'to Cart'}
            {selectedVariants.length > 0 && ` (${totalSelectedQuantity} total)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
