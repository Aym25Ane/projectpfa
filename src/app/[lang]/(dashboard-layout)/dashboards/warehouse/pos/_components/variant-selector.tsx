"use client"

import * as React from "react"
import { Package, Palette, Ruler, Settings } from "lucide-react"

import type { POSProduct, VariantSelection } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

interface VariantSelectorProps {
  product: POSProduct
  onSelect: (
    product: POSProduct,
    assignment: any,
    selection: VariantSelection
  ) => void
  onCancel: () => void
}

export function VariantSelector({
  product,
  onSelect,
  onCancel,
}: VariantSelectorProps) {
  const [selection, setSelection] = React.useState<VariantSelection>({})
  const [customValue, setCustomValue] = React.useState("")

  // Get available assignments based on current selection
  const availableAssignments = React.useMemo(() => {
    return product.productVariantAssignments.filter((assignment) => {
      const variant = assignment.productVariant

      // Check if variant matches current selection
      const matchesColor =
        !selection.colorId || variant.colorId === selection.colorId
      const matchesSize =
        !selection.sizeId || variant.sizeId === selection.sizeId
      const matchesCustomType =
        !selection.customTypeId ||
        variant.customTypeId === selection.customTypeId
      const matchesCustomValue =
        !customValue || variant.customValue === customValue

      // Must have available stock
      const hasStock = assignment.warehouseStocks.some(
        (stock) => stock.quantity - stock.reservedQuantity > 0
      )

      return (
        matchesColor &&
        matchesSize &&
        matchesCustomType &&
        matchesCustomValue &&
        hasStock
      )
    })
  }, [product.productVariantAssignments, selection, customValue])

  // Get available options for each variant type
  const availableColors = React.useMemo(() => {
    const colorIds = new Set<number>()
    product.productVariantAssignments.forEach((assignment) => {
      const variant = assignment.productVariant
      if (
        variant.colorId &&
        assignment.warehouseStocks.some(
          (stock) => stock.quantity - stock.reservedQuantity > 0
        )
      ) {
        colorIds.add(variant.colorId)
      }
    })

    return product.productVariantAssignments
      .map((a) => a.productVariant.color)
      .filter(
        (color, index, self) =>
          color &&
          colorIds.has(color.id) &&
          self.findIndex((c) => c?.id === color.id) === index
      )
  }, [product.productVariantAssignments])

  const availableSizes = React.useMemo(() => {
    const sizeIds = new Set<number>()
    product.productVariantAssignments.forEach((assignment) => {
      const variant = assignment.productVariant
      if (
        variant.sizeId &&
        assignment.warehouseStocks.some(
          (stock) => stock.quantity - stock.reservedQuantity > 0
        )
      ) {
        sizeIds.add(variant.sizeId)
      }
    })

    return product.productVariantAssignments
      .map((a) => a.productVariant.size)
      .filter(
        (size, index, self) =>
          size &&
          sizeIds.has(size.id) &&
          self.findIndex((s) => s?.id === size.id) === index
      )
      .sort((a, b) => (a?.sortOrder || 0) - (b?.sortOrder || 0))
  }, [product.productVariantAssignments])

  const availableCustomTypes = React.useMemo(() => {
    const customTypeIds = new Set<number>()
    product.productVariantAssignments.forEach((assignment) => {
      const variant = assignment.productVariant
      if (
        variant.customTypeId &&
        assignment.warehouseStocks.some(
          (stock) => stock.quantity - stock.reservedQuantity > 0
        )
      ) {
        customTypeIds.add(variant.customTypeId)
      }
    })

    return product.productVariantAssignments
      .map((a) => a.productVariant.customType)
      .filter(
        (type, index, self) =>
          type &&
          customTypeIds.has(type.id) &&
          self.findIndex((t) => t?.id === type.id) === index
      )
  }, [product.productVariantAssignments])

  // Handle selection
  const handleSelect = React.useCallback(() => {
    if (availableAssignments.length === 1) {
      const assignment = availableAssignments[0]
      onSelect(product, assignment, selection)
    }
  }, [availableAssignments, product, selection, onSelect])

  // Auto-select if only one option is available and all required selections are made
  React.useEffect(() => {
    const hasRequiredSelections =
      (availableColors.length === 0 || selection.colorId) &&
      (availableSizes.length === 0 || selection.sizeId) &&
      (availableCustomTypes.length === 0 ||
        (selection.customTypeId && customValue))

    if (hasRequiredSelections && availableAssignments.length === 1) {
      // Auto-select after a short delay to show the selection
      const timer = setTimeout(() => {
        handleSelect()
      }, 300)

      return () => clearTimeout(timer)
    }
  }, [
    availableColors.length,
    availableSizes.length,
    availableCustomTypes.length,
    selection,
    customValue,
    availableAssignments.length,
    handleSelect,
  ])

  const canSelect = availableAssignments.length === 1
  const selectedAssignment = availableAssignments[0]
  const availableQuantity =
    selectedAssignment?.warehouseStocks.reduce(
      (total, stock) => total + (stock.quantity - stock.reservedQuantity),
      0
    ) || 0

  return (
    <Dialog open={true} onOpenChange={() => onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Select Product Variant
          </DialogTitle>
          <DialogDescription>
            Choose the specific variant of {product.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Product Info */}
          <div className="text-center">
            <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-3">
              <Package className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="font-medium text-gray-900">{product.name}</h3>
            <p className="text-sm text-gray-500">{product.code}</p>
            <p className="text-lg font-semibold text-primary mt-1">
              ${product.wareHousePrice.toFixed(2)}
            </p>
          </div>

          <Separator />

          {/* Variant Selection */}
          <div className="space-y-4">
            {/* Color Selection */}
            {availableColors.length > 0 && (
              <div>
                <Label className="flex items-center gap-2 text-base font-medium mb-3">
                  <Palette className="h-4 w-4" />
                  Color
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  {availableColors.map((color) => (
                    <Button
                      key={color!.id}
                      variant={
                        selection.colorId === color!.id ? "default" : "outline"
                      }
                      onClick={() =>
                        setSelection((prev) => ({
                          ...prev,
                          colorId: color!.id,
                        }))
                      }
                      className="h-12 justify-start"
                    >
                      {color!.hexCode && (
                        <div
                          className="w-4 h-4 rounded-full border border-gray-300 mr-2"
                          style={{ backgroundColor: color!.hexCode }}
                        />
                      )}
                      {color!.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Selection */}
            {availableSizes.length > 0 && (
              <div>
                <Label className="flex items-center gap-2 text-base font-medium mb-3">
                  <Ruler className="h-4 w-4" />
                  Size
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {availableSizes.map((size) => (
                    <Button
                      key={size!.id}
                      variant={
                        selection.sizeId === size!.id ? "default" : "outline"
                      }
                      onClick={() =>
                        setSelection((prev) => ({
                          ...prev,
                          sizeId: size!.id,
                        }))
                      }
                      className="h-12"
                    >
                      {size!.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Type Selection */}
            {availableCustomTypes.length > 0 && (
              <div>
                <Label className="flex items-center gap-2 text-base font-medium mb-3">
                  <Settings className="h-4 w-4" />
                  {availableCustomTypes[0]?.name || "Custom Option"}
                </Label>
                <div className="space-y-3">
                  {availableCustomTypes.map((customType) => (
                    <div key={customType!.id}>
                      <Button
                        variant={
                          selection.customTypeId === customType!.id
                            ? "default"
                            : "outline"
                        }
                        onClick={() =>
                          setSelection((prev) => ({
                            ...prev,
                            customTypeId: customType!.id,
                          }))
                        }
                        className="w-full h-12 mb-2"
                      >
                        {customType!.name}
                      </Button>
                      {selection.customTypeId === customType!.id && (
                        <Input
                          placeholder={`Enter ${customType!.name.toLowerCase()}...`}
                          value={customValue}
                          onChange={(e) => setCustomValue(e.target.value)}
                          className="h-10"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Selection Summary */}
            {canSelect && selectedAssignment && (
              <Card className="bg-green-50 border-green-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-green-800">
                        {selectedAssignment.productVariant.name}
                      </p>
                      <p className="text-sm text-green-600">
                        SKU: {selectedAssignment.productVariant.sku}
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className="bg-green-100 text-green-800"
                    >
                      {availableQuantity} available
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No valid combination */}
            {availableAssignments.length === 0 &&
              (selection.colorId ||
                selection.sizeId ||
                (selection.customTypeId && customValue)) && (
                <Card className="bg-red-50 border-red-200">
                  <CardContent className="p-4">
                    <p className="text-red-800 text-center">
                      This combination is not available
                    </p>
                  </CardContent>
                </Card>
              )}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              onClick={onCancel}
              className="flex-1 h-12"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSelect}
              disabled={!canSelect || availableQuantity === 0}
              className="flex-1 h-12"
            >
              Add to Cart
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
