"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
} from "lucide-react"

import type { TransferProduct, TransferProductVariant } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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

const buildSelectionMap = (
  variants: TransferProductVariant[]
): Record<number, VariantSelection> => {
  const selections: Record<number, VariantSelection> = {}

  variants.forEach((variant) => {
    selections[variant.variantAssignmentId] = {
      variantAssignmentId: variant.variantAssignmentId,
      selected: false,
      quantity: 1,
    }
  })

  return selections
}

export function ProductVariantsDialog({
  product,
  isOpen,
  onOpenChange,
}: ProductVariantsDialogProps) {
  const { addManyToCart, isInCart, getCartItem } = useTransferCart()

  const [isLoading, setIsLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [bulkQuantity, setBulkQuantity] = useState(1)
  const [variantSelections, setVariantSelections] = useState<
    Record<number, VariantSelection>
  >(() => buildSelectionMap(product.variants))

  const initialSelections = useMemo(
    () => buildSelectionMap(product.variants),
    [product.variants]
  )

  const variantMap = useMemo(
    () =>
      new Map(
        product.variants.map((variant) => [
          variant.variantAssignmentId,
          variant,
        ])
      ),
    [product.variants]
  )

  useEffect(() => {
    if (!isOpen) return

    setVariantSelections({ ...initialSelections })
    setSearchTerm("")
    setBulkQuantity(1)
  }, [isOpen, initialSelections])

  const clampQuantity = (variantAssignmentId: number, value: number) => {
    const variant = variantMap.get(variantAssignmentId)
    const parsed = Number.isFinite(value) ? Math.floor(value) : 1

    if (!variant) {
      return Math.max(parsed, 1)
    }

    const max = Math.max(variant.availableQuantity, 1)
    return Math.min(Math.max(parsed, 1), max)
  }

  const handleVariantSelectionChange = (
    variantAssignmentId: number,
    field: "selected" | "quantity",
    value: boolean | number
  ) => {
    setVariantSelections((prev) => {
      const existing = prev[variantAssignmentId]
      if (!existing) return prev

      const nextEntry =
        field === "quantity"
          ? {
              ...existing,
              quantity: clampQuantity(variantAssignmentId, value as number),
            }
          : {
              ...existing,
              selected: value as boolean,
            }

      if (
        nextEntry.quantity === existing.quantity &&
        nextEntry.selected === existing.selected
      ) {
        return prev
      }

      return {
        ...prev,
        [variantAssignmentId]: nextEntry,
      }
    })
  }

  const adjustVariantQuantity = (
    variantAssignmentId: number,
    delta: number
  ) => {
    setVariantSelections((prev) => {
      const existing = prev[variantAssignmentId]
      if (!existing) return prev

      const nextQuantity = clampQuantity(
        variantAssignmentId,
        existing.quantity + delta
      )

      if (nextQuantity === existing.quantity) {
        return prev
      }

      return {
        ...prev,
        [variantAssignmentId]: {
          ...existing,
          quantity: nextQuantity,
        },
      }
    })
  }

  const normalizedSearch = searchTerm.trim().toLowerCase()

  const filteredVariants = useMemo(() => {
    if (!normalizedSearch) {
      return product.variants
    }

    return product.variants.filter((variant) => {
      const haystack = [
        variant.variantName,
        variant.sizeName,
        variant.colorName,
        variant.customType,
        variant.customValue,
        product.code,
        product.name,
        variant.variantAssignmentId.toString(),
      ]

      return haystack.some((value) =>
        value?.toLowerCase().includes(normalizedSearch)
      )
    })
  }, [product.variants, product.code, product.name, normalizedSearch])

  const selectableVariants = useMemo(
    () =>
      filteredVariants.filter(
        (variant) =>
          variant.availableQuantity > 0 &&
          !isInCart(variant.variantAssignmentId)
      ),
    [filteredVariants, isInCart]
  )

  const selectedVariants = useMemo(
    () =>
      Object.values(variantSelections).filter(
        (selection) =>
          selection.selected && !isInCart(selection.variantAssignmentId)
      ),
    [variantSelections, isInCart]
  )

  const totalSelectedQuantity = useMemo(() => {
    return selectedVariants.reduce((sum, selection) => {
      const variant = variantMap.get(selection.variantAssignmentId)
      const max = Math.max(variant?.availableQuantity ?? 1, 1)
      const parsed = Number.isFinite(selection.quantity)
        ? Math.floor(selection.quantity)
        : 1
      const clamped = Math.min(Math.max(parsed, 1), max)
      return sum + clamped
    }, 0)
  }, [selectedVariants, variantMap])

  const selectedSelectableCount = useMemo(
    () =>
      selectableVariants.filter(
        (variant) => variantSelections[variant.variantAssignmentId]?.selected
      ).length,
    [selectableVariants, variantSelections]
  )

  const allSelectableChecked =
    selectableVariants.length > 0 &&
    selectedSelectableCount === selectableVariants.length

  const isIndeterminate =
    selectedSelectableCount > 0 &&
    selectedSelectableCount < selectableVariants.length

  const handleSelectAll = (checked: boolean) => {
    setVariantSelections((prev) => {
      const next = { ...prev }

      filteredVariants.forEach((variant) => {
        if (
          variant.availableQuantity <= 0 ||
          isInCart(variant.variantAssignmentId)
        ) {
          return
        }

        const current = next[variant.variantAssignmentId]

        next[variant.variantAssignmentId] = {
          ...(current ?? {
            variantAssignmentId: variant.variantAssignmentId,
            quantity: 1,
            selected: false,
          }),
          selected: checked,
        }
      })

      return next
    })
  }

  const handleSetAllQuantities = () => {
    if (bulkQuantity <= 0) return

    setVariantSelections((prev) => {
      const next = { ...prev }

      filteredVariants.forEach((variant) => {
        const selection = next[variant.variantAssignmentId]
        if (!selection?.selected) return

        next[variant.variantAssignmentId] = {
          ...selection,
          quantity: clampQuantity(variant.variantAssignmentId, bulkQuantity),
        }
      })

      return next
    })
  }

  const handleAddSelectedToCart = () => {
    if (selectedVariants.length === 0) return

    setIsLoading(true)
    try {
      const itemsToAdd = selectedVariants.flatMap((selection) => {
        const variant = variantMap.get(selection.variantAssignmentId)
        if (!variant) return []

        const quantity = clampQuantity(
          selection.variantAssignmentId,
          selection.quantity
        )

        if (quantity <= 0) return []

        return [
          {
            productId: product.id,
            variantAssignmentId: variant.variantAssignmentId,
            productName: product.name,
            productCode: product.code,
            variantName: variant.variantName,
            quantity,
            availableStock: variant.availableQuantity,
            reservedQuantity: variant.reservedQuantity,
            image: product.image,
            buyPrice: product.buyPrice,
          },
        ]
      })

      addManyToCart(itemsToAdd)

      setVariantSelections({ ...initialSelections })
      onOpenChange(false)
    } finally {
      setIsLoading(false)
    }
  }

  const formatNumber = (value: number) => value.toLocaleString()

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex w-full max-w-[95vw] flex-col overflow-hidden p-0 sm:max-w-4xl lg:max-w-5xl xl:max-w-6xl"
        style={{ maxHeight: "90vh" }}
      >
        <div className="flex flex-1 min-h-0 flex-col">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle className="text-lg sm:text-xl">
              Select Variants
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-6 pb-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="select-all-variants"
                  checked={
                    allSelectableChecked
                      ? true
                      : isIndeterminate
                        ? "indeterminate"
                        : false
                  }
                  onCheckedChange={(state) => handleSelectAll(state === true)}
                  disabled={selectableVariants.length === 0 || isLoading}
                />
                <Label htmlFor="select-all-variants" className="text-sm">
                  Select all available (
                  {formatNumber(selectableVariants.length)} of{" "}
                  {formatNumber(filteredVariants.length)})
                </Label>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search variants or attributes"
                    className="pl-10"
                    disabled={isLoading}
                  />
                </div>

                {selectedVariants.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      value={bulkQuantity}
                      onChange={(event) =>
                        setBulkQuantity(
                          Math.max(1, Number.parseInt(event.target.value) || 1)
                        )
                      }
                      className="h-9 w-24"
                      placeholder="Qty"
                      disabled={isLoading}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSetAllQuantities}
                      disabled={isLoading}
                    >
                      Apply to selected
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className="relative flex-1 min-h-0 overflow-auto px-6 pb-6"
            aria-busy={isLoading}
          >
            {isLoading && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-lg bg-background/85 backdrop-blur-sm">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span className="text-sm font-medium text-muted-foreground">
                  Adding selected variants...
                </span>
              </div>
            )}

            <div className="hidden h-full md:flex md:flex-col">
              <div className="flex-1 overflow-hidden">
                <div className="h-full overflow-auto rounded-lg border">
                  <div className="min-w-[900px]">
                    <Table className="w-full">
                      <TableHeader className="sticky top-0 z-10 bg-card">
                        <TableRow>
                          <TableHead className="w-12">Select</TableHead>
                          <TableHead className="min-w-[200px]">
                            Variant
                          </TableHead>
                          <TableHead className="w-48">Attributes</TableHead>
                          <TableHead className="w-28 text-center">
                            Available
                          </TableHead>
                          <TableHead className="w-40">Quantity</TableHead>
                          <TableHead className="w-32">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredVariants.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={6}
                              className="py-12 text-center text-sm text-muted-foreground"
                            >
                              No variants match your current filters.
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredVariants.map((variant) => {
                            const selection =
                              variantSelections[variant.variantAssignmentId]
                            const cartItem = getCartItem(
                              variant.variantAssignmentId
                            )
                            const inCart = isInCart(variant.variantAssignmentId)
                            const isOutOfStock = variant.availableQuantity <= 0
                            const quantityExceeded =
                              (selection?.quantity ?? 0) >
                              variant.availableQuantity

                            return (
                              <TableRow
                                key={variant.variantAssignmentId}
                                className={inCart ? "bg-muted/40" : undefined}
                              >
                                <TableCell className="align-middle">
                                  <Checkbox
                                    checked={
                                      selection?.selected && !inCart
                                        ? true
                                        : false
                                    }
                                    onCheckedChange={(state) =>
                                      handleVariantSelectionChange(
                                        variant.variantAssignmentId,
                                        "selected",
                                        state === true
                                      )
                                    }
                                    disabled={
                                      inCart || isOutOfStock || isLoading
                                    }
                                    aria-label={`Select ${variant.variantName}`}
                                  />
                                </TableCell>
                                <TableCell className="align-middle font-medium">
                                  <div className="flex flex-col text-sm">
                                    <span>{variant.variantName}</span>
                                    <span className="text-xs text-muted-foreground">
                                      #{variant.variantAssignmentId}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="align-middle text-sm">
                                  <div className="flex flex-col gap-1">
                                    {variant.sizeName && (
                                      <Badge
                                        variant="secondary"
                                        className="w-fit"
                                      >
                                        Size: {variant.sizeName}
                                      </Badge>
                                    )}
                                    {variant.colorName && (
                                      <div className="flex items-center gap-2 text-xs">
                                        <span
                                          className="h-4 w-4 rounded-full border"
                                          style={{
                                            backgroundColor:
                                              variant.colorHex || "#f3f4f6",
                                          }}
                                        />
                                        <span>{variant.colorName}</span>
                                      </div>
                                    )}
                                    {variant.customType && (
                                      <Badge
                                        variant="outline"
                                        className="w-fit"
                                      >
                                        {variant.customType}:{" "}
                                        {variant.customValue}
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="align-middle text-center">
                                  <Badge
                                    variant={
                                      isOutOfStock ? "destructive" : "default"
                                    }
                                    className="justify-center"
                                  >
                                    {formatNumber(variant.availableQuantity)}
                                  </Badge>
                                </TableCell>
                                <TableCell className="align-middle">
                                  {inCart ? (
                                    <Badge
                                      variant="secondary"
                                      className="gap-1"
                                    >
                                      <ShoppingCart className="h-3 w-3" />
                                      In cart (
                                      {formatNumber(cartItem?.quantity ?? 0)})
                                    </Badge>
                                  ) : (
                                    <div className="flex flex-col gap-1">
                                      <div className="inline-flex items-center gap-1">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          className="h-8 w-8 bg-transparent"
                                          disabled={
                                            !selection?.selected ||
                                            isOutOfStock ||
                                            (selection?.quantity ?? 1) <= 1 ||
                                            isLoading
                                          }
                                          onClick={() =>
                                            adjustVariantQuantity(
                                              variant.variantAssignmentId,
                                              -1
                                            )
                                          }
                                        >
                                          <Minus className="h-3 w-3" />
                                        </Button>
                                        <Input
                                          type="number"
                                          inputMode="numeric"
                                          min={1}
                                          max={Math.max(
                                            variant.availableQuantity,
                                            1
                                          )}
                                          value={selection?.quantity ?? 1}
                                          onChange={(event) =>
                                            handleVariantSelectionChange(
                                              variant.variantAssignmentId,
                                              "quantity",
                                              Number.parseInt(
                                                event.target.value
                                              ) || 1
                                            )
                                          }
                                          onBlur={(event) =>
                                            handleVariantSelectionChange(
                                              variant.variantAssignmentId,
                                              "quantity",
                                              Number.parseInt(
                                                event.target.value
                                              ) || 1
                                            )
                                          }
                                          disabled={
                                            !selection?.selected ||
                                            isOutOfStock ||
                                            isLoading
                                          }
                                          className="h-9 w-20 text-center"
                                          aria-label={`Quantity for ${variant.variantName}`}
                                        />
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          className="h-8 w-8 bg-transparent"
                                          disabled={
                                            !selection?.selected ||
                                            isOutOfStock ||
                                            (selection?.quantity ?? 0) >=
                                              variant.availableQuantity ||
                                            isLoading
                                          }
                                          onClick={() =>
                                            adjustVariantQuantity(
                                              variant.variantAssignmentId,
                                              1
                                            )
                                          }
                                        >
                                          <Plus className="h-3 w-3" />
                                        </Button>
                                      </div>
                                      {quantityExceeded && (
                                        <p className="text-xs text-destructive">
                                          Max{" "}
                                          {formatNumber(
                                            variant.availableQuantity
                                          )}{" "}
                                          available
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell className="align-middle">
                                  {inCart ? (
                                    <Badge
                                      variant="secondary"
                                      className="gap-1"
                                    >
                                      <Check className="h-3 w-3" /> Added
                                    </Badge>
                                  ) : isOutOfStock ? (
                                    <Badge
                                      variant="destructive"
                                      className="gap-1"
                                    >
                                      <AlertTriangle className="h-3 w-3" /> Out
                                      of stock
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline">Available</Badge>
                                  )}
                                </TableCell>
                              </TableRow>
                            )
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </div>

            <div className="h-full md:hidden">
              <div className="h-full min-h-0 overflow-auto rounded-lg border">
                <div className="space-y-3 p-3">
                  {filteredVariants.length === 0 ? (
                    <div className="py-12 text-center text-sm text-muted-foreground">
                      No variants match your current filters.
                    </div>
                  ) : (
                    filteredVariants.map((variant) => {
                      const selection =
                        variantSelections[variant.variantAssignmentId]
                      const cartItem = getCartItem(variant.variantAssignmentId)
                      const inCart = isInCart(variant.variantAssignmentId)
                      const isOutOfStock = variant.availableQuantity <= 0
                      const quantityExceeded =
                        (selection?.quantity ?? 0) > variant.availableQuantity

                      return (
                        <div
                          key={variant.variantAssignmentId}
                          className="rounded-lg border bg-card p-4 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-sm">
                                {variant.variantName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                #{variant.variantAssignmentId}
                              </p>
                            </div>
                            <Checkbox
                              checked={
                                selection?.selected && !inCart ? true : false
                              }
                              onCheckedChange={(state) =>
                                handleVariantSelectionChange(
                                  variant.variantAssignmentId,
                                  "selected",
                                  state === true
                                )
                              }
                              disabled={inCart || isOutOfStock || isLoading}
                              aria-label={`Select ${variant.variantName}`}
                            />
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            {variant.sizeName && (
                              <Badge variant="secondary" className="w-fit">
                                Size: {variant.sizeName}
                              </Badge>
                            )}
                            {variant.colorName && (
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-4 w-4 rounded-full border"
                                  style={{
                                    backgroundColor:
                                      variant.colorHex || "#f3f4f6",
                                  }}
                                />
                                <span>{variant.colorName}</span>
                              </div>
                            )}
                            {variant.customType && (
                              <Badge variant="outline" className="w-fit">
                                {variant.customType}: {variant.customValue}
                              </Badge>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <Badge
                              variant={
                                isOutOfStock ? "destructive" : "secondary"
                              }
                            >
                              Available:{" "}
                              {formatNumber(variant.availableQuantity)}
                            </Badge>
                            {inCart && (
                              <Badge variant="outline" className="gap-1">
                                <ShoppingCart className="h-3 w-3" />
                                In cart {formatNumber(cartItem?.quantity ?? 0)}
                              </Badge>
                            )}
                          </div>

                          {!inCart && (
                            <div className="mt-4 flex items-center justify-between gap-3">
                              <div className="inline-flex flex-1 items-center justify-between rounded-md border">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-9 w-9"
                                  disabled={
                                    !selection?.selected ||
                                    isOutOfStock ||
                                    (selection?.quantity ?? 1) <= 1 ||
                                    isLoading
                                  }
                                  onClick={() =>
                                    adjustVariantQuantity(
                                      variant.variantAssignmentId,
                                      -1
                                    )
                                  }
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <Input
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={Math.max(variant.availableQuantity, 1)}
                                  value={selection?.quantity ?? 1}
                                  onChange={(event) =>
                                    handleVariantSelectionChange(
                                      variant.variantAssignmentId,
                                      "quantity",
                                      Number.parseInt(event.target.value) || 1
                                    )
                                  }
                                  onBlur={(event) =>
                                    handleVariantSelectionChange(
                                      variant.variantAssignmentId,
                                      "quantity",
                                      Number.parseInt(event.target.value) || 1
                                    )
                                  }
                                  disabled={
                                    !selection?.selected ||
                                    isOutOfStock ||
                                    isLoading
                                  }
                                  className="h-9 w-20 border-0 text-center"
                                  aria-label={`Quantity for ${variant.variantName}`}
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-9 w-9"
                                  disabled={
                                    !selection?.selected ||
                                    isOutOfStock ||
                                    (selection?.quantity ?? 0) >=
                                      variant.availableQuantity ||
                                    isLoading
                                  }
                                  onClick={() =>
                                    adjustVariantQuantity(
                                      variant.variantAssignmentId,
                                      1
                                    )
                                  }
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          )}

                          {!inCart && quantityExceeded && (
                            <p className="mt-2 text-xs text-destructive">
                              Max {formatNumber(variant.availableQuantity)}{" "}
                              available
                            </p>
                          )}

                          <div className="mt-4">
                            {inCart ? (
                              <Badge variant="secondary" className="gap-1">
                                <Check className="h-3 w-3" /> Added
                              </Badge>
                            ) : isOutOfStock ? (
                              <Badge variant="destructive" className="gap-1">
                                <AlertTriangle className="h-3 w-3" /> Out of
                                stock
                              </Badge>
                            ) : (
                              <Badge variant="outline">Available</Badge>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 border-t bg-background px-6 py-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAddSelectedToCart}
            disabled={selectedVariants.length === 0 || isLoading}
            className="gap-2"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
            Add
            {selectedVariants.length > 0
              ? ` ${selectedVariants.length} variant${selectedVariants.length > 1 ? "s" : ""}`
              : " selected variants"}
            {selectedVariants.length > 0 &&
              ` • ${formatNumber(totalSelectedQuantity)} total qty`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
