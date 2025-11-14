"use client"

import * as React from "react"

import type {
  ProductInventorySnapshot,
  ReminderProductOption,
  ReminderProductSelection,
  WhatsappReminderDictionary,
} from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MultiSelect } from "@/components/ui/multi-select"

interface ProductSelectOption {
  label: string
  value: string
  description?: string
}

export interface SelectedProductDetail {
  selection: ReminderProductSelection
  product?: ReminderProductOption
  inventory?: ProductInventorySnapshot
  totalAvailable: number
}

interface ProductSelectionCardProps {
  dictionary: WhatsappReminderDictionary["products"]
  options: ProductSelectOption[]
  selectedIds: string[]
  selectedProducts: SelectedProductDetail[]
  onSelectionChange: (values: string[]) => void
  onMoveProduct: (productId: number, direction: "up" | "down") => void
  onRemoveProduct: (productId: number) => void
  isFetchingInventory: boolean
}

export const ProductSelectionCard = React.memo(function ProductSelectionCard({
  dictionary,
  options,
  selectedIds,
  selectedProducts,
  onSelectionChange,
  onMoveProduct,
  onRemoveProduct,
  isFetchingInventory,
}: ProductSelectionCardProps) {
  return (
    <div className="flex flex-col gap-4">
      <MultiSelect
        options={options}
        selected={selectedIds}
        onChange={onSelectionChange}
        placeholder={dictionary.placeholder}
      />

      {selectedProducts.length === 0 ? (
        <p className="text-sm text-muted-foreground">{dictionary.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {selectedProducts.map(
            ({ selection, product, inventory, totalAvailable }, index) => (
              <li
                key={selection.productId}
                className="flex flex-col gap-2 rounded-lg border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {product?.name ?? `#${selection.productId}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {dictionary.stockLabel.replace(
                        "{count}",
                        (inventory?.variants.length ?? 0).toString()
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{totalAvailable}</Badge>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => onMoveProduct(selection.productId, "up")}
                        disabled={index === 0}
                        aria-label={dictionary.moveUp}
                      >
                        ↑
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          onMoveProduct(selection.productId, "down")
                        }
                        disabled={index === selectedProducts.length - 1}
                        aria-label={dictionary.moveDown}
                      >
                        ↓
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => onRemoveProduct(selection.productId)}
                        aria-label={dictionary.remove}
                      >
                        ✕
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {inventory?.variants.map((variant) => (
                    <div
                      key={variant.variantAssignmentId}
                      className="rounded-md border bg-muted/50 px-3 py-2"
                    >
                      <p className="text-sm font-medium">
                        {variant.variantName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {variant.availableQuantity}
                      </p>
                    </div>
                  ))}
                </div>
              </li>
            )
          )}
        </ul>
      )}

      {isFetchingInventory && (
        <p className="text-xs text-muted-foreground">
          {"Refreshing stock snapshot..."}
        </p>
      )}

      <p className="text-xs text-muted-foreground">{dictionary.reorderHint}</p>
    </div>
  )
})
