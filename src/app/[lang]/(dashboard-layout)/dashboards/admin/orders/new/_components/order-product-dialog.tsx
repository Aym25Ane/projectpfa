"use client"

import * as React from "react"
import { useState } from "react"
import Image from "next/image"
import { toast } from "sonner"
import {
  AlertTriangle,
  Loader2,
  Package2,
  Plus,
  ShoppingCart,
  TrendingUp,
} from "lucide-react"

import type { VariantDisplaySource } from "@/lib/variant-display"
import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { OrderCartItem } from "../types"

import { formatCurrency } from "@/lib/utils"
import {
  buildVariantMatrix,
  resolveVariantColorHex,
} from "@/lib/variant-display"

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { addManualOrderItems } from "../_lib/actions"
import { getProductVariantsForOrder } from "../_lib/queries"

type OrderDialogVariant = VariantDisplaySource & {
  variantAssignmentId: number
  warehouseStockId: number
  variantId: number
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  isOrderable: boolean
  sizeSortOrder?: number | null
}

interface OrderProductDialogProps {
  productId: number | null
  warehouseId: number
  isOpen: boolean
  onClose: () => void
  cartItems: OrderCartItem[]
  onAddToCart: (item: OrderCartItem, isExisting: boolean) => void
  dictionary?: SellerDashboardDictionary["orders"]["create"]["productDialog"]
  locale?: LocaleType
}

export function OrderProductDialog({
  productId,
  warehouseId,
  isOpen,
  onClose,
  cartItems,
  onAddToCart,
  dictionary,
  locale,
}: OrderProductDialogProps) {
  const [productData, setProductData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, setAddingVariant] = useState<number | null>(null)
  const [addingVariants, setAddingVariants] = useState<Set<number>>(new Set())

  const resolvedLocale = locale ?? "en"

  const titlesDictionary = dictionary?.titles
  const descriptionsDictionary = dictionary?.descriptions
  const productInfoDictionary = dictionary?.productInfo
  const summaryDictionary = dictionary?.summary
  const reservedDictionary = dictionary?.reserved
  const tableDictionary = dictionary?.table
  const badgesDictionary = dictionary?.badges
  const buttonsDictionary = dictionary?.buttons
  const messagesDictionary = dictionary?.messages

  const formatTemplate = React.useCallback(
    (template: string | undefined, values: Record<string, string | number>) => {
      if (!template) return undefined

      return Object.entries(values).reduce(
        (accumulator, [key, value]) =>
          accumulator.replace(new RegExp(`{${key}}`, "g"), String(value)),
        template
      )
    },
    []
  )

  const fetchProductData = React.useCallback(async () => {
    if (!productId) return

    setLoading(true)
    setError(null)

    try {
      const data = await getProductVariantsForOrder(productId, warehouseId)

      if (data) {
        setProductData(data)
      } else {
        setError(
          messagesDictionary?.notFound ?? "Product not found in this warehouse"
        )
      }
    } catch (err) {
      if (err instanceof Error && err.message) {
        setError(err.message)
      } else {
        setError(
          messagesDictionary?.loadFailed ?? "Failed to load product data"
        )
      }
    } finally {
      setLoading(false)
    }
  }, [
    warehouseId,
    productId,
    messagesDictionary?.notFound,
    messagesDictionary?.loadFailed,
  ])

  React.useEffect(() => {
    if (isOpen && productId) {
      fetchProductData()
    } else {
      setProductData(null)
      setError(null)
    }
  }, [isOpen, productId, fetchProductData])

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      locale: resolvedLocale,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat(resolvedLocale).format(num)
  }

  const getVariantCartQuantity = (variantAssignmentId: number) => {
    const cartItem = cartItems.find(
      (item) => item.variantAssignmentId === variantAssignmentId
    )
    return cartItem?.quantity || 0
  }

  const handleAddVariant = async (variant: any) => {
    if (!productData) return

    if (addingVariants.has(variant.variantAssignmentId)) {
      return
    }

    const cartQuantity = getVariantCartQuantity(variant.variantAssignmentId)
    const availableQuantity = variant.quantity - variant.reservedQuantity

    if (cartQuantity >= availableQuantity) {
      toast.error(
        formatTemplate(messagesDictionary?.addLimit, {
          available: formatNumber(availableQuantity),
          inCart: formatNumber(cartQuantity),
        }) ??
          `Cannot add more items. Available: ${formatNumber(availableQuantity)}, In cart: ${formatNumber(cartQuantity)}`
      )
      return
    }

    setAddingVariants((prev) => {
      const next = new Set(prev)
      next.add(variant.variantAssignmentId)
      return next
    })
    setAddingVariant(variant.variantAssignmentId)

    try {
      const result = await addManualOrderItems(
        [
          {
            productId: productData.id,
            variantAssignmentId: variant.variantAssignmentId,
            warehouseStockId: variant.warehouseStockId,
            quantity: 1,
          },
        ],
        warehouseId
      )

      if (result.success && result.items) {
        const item = result.items[0]

        const existingItem = cartItems.find(
          (cartItem) =>
            cartItem.variantAssignmentId === variant.variantAssignmentId
        )

        onAddToCart(item, !!existingItem)
        toast.success(
          formatTemplate(messagesDictionary?.addSuccess, {
            product: productData.name,
          }) ?? `Added ${productData.name} to cart`
        )
      } else {
        toast.error(
          result.error ?? messagesDictionary?.addFailed ?? "Failed to add item"
        )
      }
    } catch (err) {
      console.error("Failed to add product:", err)
      toast.error(
        messagesDictionary?.addFailed ?? "Failed to add product to cart"
      )
    } finally {
      setAddingVariants((prev) => {
        const next = new Set(prev)
        next.delete(variant.variantAssignmentId)
        return next
      })
      setAddingVariant(null)
    }
  }

  const variantMatrix = React.useMemo(
    () =>
      buildVariantMatrix<OrderDialogVariant>(
        productData?.variants as OrderDialogVariant[] | undefined
      ),
    [productData?.variants]
  )

  const orderedSizes = React.useMemo(() => {
    if (!variantMatrix.hasVariants) {
      return []
    }

    if (!productData?.variants?.length) {
      return variantMatrix.allSizes
    }

    const sizeOrderMap = new Map<string, number>()

    productData.variants.forEach((variant: OrderDialogVariant) => {
      const sizeName = variant.sizeName ?? "Standard"
      const sortOrder =
        typeof variant.sizeSortOrder === "number"
          ? variant.sizeSortOrder
          : Number.MAX_SAFE_INTEGER
      const existing = sizeOrderMap.get(sizeName)
      if (existing === undefined || sortOrder < existing) {
        sizeOrderMap.set(sizeName, sortOrder)
      }
    })

    if (sizeOrderMap.size === 0) {
      return variantMatrix.allSizes
    }

    const collator = new Intl.Collator(resolvedLocale, {
      sensitivity: "base",
      usage: "sort",
    })

    return [...variantMatrix.allSizes].sort((a, b) => {
      const orderA = sizeOrderMap.get(a) ?? Number.MAX_SAFE_INTEGER
      const orderB = sizeOrderMap.get(b) ?? Number.MAX_SAFE_INTEGER
      if (orderA === orderB) {
        return collator.compare(a, b)
      }
      return orderA - orderB
    })
  }, [
    variantMatrix.allSizes,
    variantMatrix.hasVariants,
    productData?.variants,
    resolvedLocale,
  ])

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-full max-w-[95vw] sm:max-w-5xl lg:max-w-6xl xl:max-w-7xl max-h-[90vh] overflow-hidden p-0">
        <DialogHeader className="px-3 pt-4 sm:px-6 sm:pt-6">
          <DialogTitle className="flex flex-wrap items-center justify-center gap-2 text-center sm:justify-start sm:text-left">
            <ShoppingCart className="h-5 w-5" />
            {productData
              ? (formatTemplate(titlesDictionary?.default, {
                  product: productData.name,
                }) ?? `${productData.name} - Select Variant to Order`)
              : (titlesDictionary?.loading ?? "Loading...")}
          </DialogTitle>
          <DialogDescription className="text-center text-sm text-muted-foreground sm:text-left">
            {productData
              ? (formatTemplate(descriptionsDictionary?.default, {
                  code: productData.code,
                }) ??
                `Choose a variant of ${productData.code} to add to your order`)
              : (descriptionsDictionary?.loading ??
                "Loading product information...")}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto px-2 pb-6 sm:px-6">
          <div className="space-y-6">
            {loading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            )}

            {error && (
              <Card className="border-red-200">
                <CardContent className="px-3 pt-6 sm:px-6">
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
                    {buttonsDictionary?.retry ?? "Try Again"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {productData && (
              <>
                <Card>
                  <CardContent className="px-3 pt-6 sm:px-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
                      <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0 self-center sm:self-start">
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

                      <div className="flex-1 space-y-2 text-center sm:text-left">
                        <div>
                          <h3 className="text-lg font-semibold">
                            {productData.name}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {productData.code}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2 text-sm sm:justify-start sm:gap-4">
                          <Badge
                            variant="outline"
                            className="w-fit text-xs sm:text-sm"
                          >
                            {productData.categoryName}
                          </Badge>
                          <span className="text-muted-foreground">
                            {productInfoDictionary?.priceLabel ?? "Price:"}{" "}
                            {formatPrice(productData.sellingPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-medium uppercase tracking-wide sm:text-sm">
                        {summaryDictionary?.totalItems?.label ?? "Total Items"}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold sm:text-2xl">
                        {formatNumber(productData.totalQuantity)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {summaryDictionary?.totalItems?.caption ??
                          "In this warehouse"}
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-medium uppercase tracking-wide sm:text-sm">
                        {summaryDictionary?.available?.label ?? "Available"}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold text-green-600 sm:text-2xl">
                        {formatNumber(productData.availableQuantity)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {summaryDictionary?.available?.caption ??
                          "Ready for sale"}
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide sm:text-sm">
                        <TrendingUp className="h-4 w-4" />
                        {summaryDictionary?.totalValue?.label ?? "Total Value"}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold sm:text-2xl">
                        {formatPrice(
                          productData.totalQuantity * productData.sellingPrice
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {summaryDictionary?.totalValue?.caption ??
                          "Inventory valuation"}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {productData.reservedQuantity > 0 && (
                  <Card className="border-orange-200">
                    <CardContent className="px-3 pt-6 sm:px-6">
                      <div className="flex items-center gap-2 text-orange-600">
                        <AlertTriangle className="h-5 w-5" />
                        <span className="font-medium">
                          {formatTemplate(reservedDictionary?.label, {
                            count: formatNumber(productData.reservedQuantity),
                          }) ??
                            `${formatNumber(productData.reservedQuantity)} items reserved`}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {reservedDictionary?.caption ??
                          "These items are reserved for not confirmed orders"}
                      </p>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader className="space-y-2 px-3 pt-6 sm:flex sm:items-center sm:justify-between sm:space-y-0 sm:px-6">
                    <CardTitle className="text-base font-semibold sm:text-lg">
                      {tableDictionary?.title ??
                        "Select Variant to Add to Order"}
                    </CardTitle>
                    <Badge
                      variant="outline"
                      className="w-fit text-xs sm:text-sm"
                    >
                      {formatTemplate(tableDictionary?.variantsBadge, {
                        count: productData.variantCount,
                      }) ?? `${productData.variantCount} variants`}
                    </Badge>
                  </CardHeader>
                  <CardContent className="px-3 pb-6 sm:px-6">
                    {!variantMatrix.hasVariants ? (
                      <div className="py-8 text-center">
                        <Package2 className="mb-4 mx-auto h-12 w-12 text-muted-foreground" />
                        <div className="mb-2 text-lg font-medium">
                          {tableDictionary?.noVariantsTitle ??
                            "No Variants Found"}
                        </div>
                        <div className="text-muted-foreground">
                          {tableDictionary?.noVariantsDescription ??
                            "This product doesn't have any variants in this warehouse."}
                        </div>
                      </div>
                    ) : (
                      <div className="-mx-3 overflow-x-auto px-3 touch-pan-x sm:mx-0 sm:px-0">
                        <div className="min-w-max">
                          <Table className="min-w-full border-collapse">
                            <TableHeader>
                              <TableRow>
                                <TableHead className="w-28 whitespace-nowrap bg-background text-center text-xs font-semibold sm:sticky sm:left-0 sm:z-20 sm:w-36 sm:text-sm">
                                  {tableDictionary?.columnLabel ??
                                    "Color / Size"}
                                </TableHead>
                                {orderedSizes.map((size) => (
                                  <TableHead
                                    key={size}
                                    className="min-w-[90px] whitespace-nowrap text-center text-xs font-semibold sm:min-w-[130px] sm:text-sm"
                                  >
                                    {size}
                                  </TableHead>
                                ))}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {Array.from(
                                variantMatrix.variantsByColor.entries()
                              ).map(([colorName, colorEntry]) => {
                                const colorHex = resolveVariantColorHex(
                                  colorEntry.sample
                                )

                                return (
                                  <TableRow key={colorName}>
                                    <TableCell className="bg-background align-top font-medium sm:sticky sm:left-0 sm:z-10">
                                      <div className="flex flex-col items-center gap-2 sm:gap-3">
                                        <span
                                          className="h-8 w-8 flex-shrink-0 rounded-full border border-border sm:h-10 sm:w-10"
                                          style={{ backgroundColor: colorHex }}
                                        />
                                        <span className="text-center text-[11px] font-medium sm:text-sm">
                                          {colorName}
                                        </span>
                                      </div>
                                    </TableCell>

                                    {orderedSizes.map((size) => {
                                      const variant =
                                        colorEntry.bySize.get(size)

                                      if (!variant) {
                                        return (
                                          <TableCell
                                            key={size}
                                            className="p-2 text-center align-top sm:p-3"
                                          >
                                            <span className="text-xs text-muted-foreground sm:text-sm">
                                              —
                                            </span>
                                          </TableCell>
                                        )
                                      }

                                      const cartQuantity =
                                        getVariantCartQuantity(
                                          variant.variantAssignmentId
                                        )
                                      const isAdding = addingVariants.has(
                                        variant.variantAssignmentId
                                      )
                                      const computedAvailable =
                                        variant.availableQuantity ??
                                        variant.quantity -
                                          variant.reservedQuantity
                                      const availableQuantity = Math.max(
                                        computedAvailable,
                                        0
                                      )
                                      const reservedQuantity =
                                        variant.reservedQuantity ?? 0
                                      const canAddMore =
                                        cartQuantity < availableQuantity &&
                                        !isAdding
                                      const addLimitMessage =
                                        formatTemplate(
                                          messagesDictionary?.addLimit,
                                          {
                                            available:
                                              formatNumber(availableQuantity),
                                            inCart: formatNumber(cartQuantity),
                                          }
                                        ) ??
                                        `Cannot add more items. Available: ${formatNumber(availableQuantity)}, In cart: ${formatNumber(cartQuantity)}`

                                      return (
                                        <TableCell
                                          key={size}
                                          className="p-2 text-center align-top sm:p-3"
                                        >
                                          <div className="flex flex-col gap-2">
                                            <div className="flex flex-wrap items-center justify-center gap-2">
                                              <Badge
                                                className="bg-black text-white px-2 py-0.5 text-[11px] font-semibold tracking-wide sm:text-xs"
                                                title={
                                                  badgesDictionary?.available ??
                                                  "Available quantity"
                                                }
                                                aria-label={`${
                                                  badgesDictionary?.available ??
                                                  "Available quantity"
                                                } ${formatNumber(availableQuantity)}`}
                                              >
                                                {formatNumber(
                                                  availableQuantity
                                                )}
                                              </Badge>
                                              <Badge
                                                variant="secondary"
                                                className="px-2 py-0.5 text-[11px] font-semibold tracking-wide sm:text-xs"
                                                title={
                                                  badgesDictionary?.reserved ??
                                                  "Reserved quantity"
                                                }
                                                aria-label={`${
                                                  badgesDictionary?.reserved ??
                                                  "Reserved quantity"
                                                } ${formatNumber(reservedQuantity)}`}
                                              >
                                                {formatNumber(reservedQuantity)}
                                              </Badge>
                                            </div>
                                            {cartQuantity > 0 && (
                                              <Badge
                                                variant="default"
                                                className="px-2 py-0.5 text-[11px] sm:text-xs bg-blue-500"
                                              >
                                                {formatTemplate(
                                                  badgesDictionary?.cart,
                                                  {
                                                    count:
                                                      formatNumber(
                                                        cartQuantity
                                                      ),
                                                  }
                                                ) ??
                                                  `Cart: ${formatNumber(cartQuantity)}`}
                                              </Badge>
                                            )}

                                            <Button
                                              size="sm"
                                              onClick={() =>
                                                handleAddVariant(variant)
                                              }
                                              disabled={
                                                !variant.isOrderable ||
                                                isAdding ||
                                                !canAddMore
                                              }
                                              className="w-full text-xs"
                                              title={
                                                !canAddMore
                                                  ? addLimitMessage
                                                  : (buttonsDictionary?.add ??
                                                    "Add")
                                              }
                                            >
                                              {isAdding ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                              ) : !canAddMore ? (
                                                (buttonsDictionary?.max ??
                                                "Max")
                                              ) : (
                                                <>
                                                  <Plus className="mr-1 h-3 w-3" />
                                                  {buttonsDictionary?.add ??
                                                    "Add"}
                                                </>
                                              )}
                                            </Button>
                                          </div>
                                        </TableCell>
                                      )
                                    })}
                                  </TableRow>
                                )
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
