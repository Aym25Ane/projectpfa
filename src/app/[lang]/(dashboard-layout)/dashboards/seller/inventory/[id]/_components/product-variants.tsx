"use client"

import * as React from "react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { ProductVariantDetail } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DynamicIcon } from "@/components/dynamic-icon"
import { getProductVariantsByWarehouse } from "../_lib/actions"

interface ProductVariantsProps {
  product: {
    id: number
    variantType: string
    variants: ProductVariantDetail[]
    warehouseScopes: { id: number; name: string; city: string }[]
    selectedWarehouseId?: number
  }
  dictionary: SellerDashboardDictionary["inventory"]["productDetail"]["variants"]
  locale: LocaleType
}

function getVariantStockInfo(
  variant: ProductVariantDetail,
  warehouseId?: number
) {
  let totalQuantity = 0
  let totalReserved = 0
  let totalAvailable = 0
  const relevantStocks = warehouseId
    ? variant.stocks.filter((stock) => stock.warehouseId === warehouseId)
    : variant.stocks
  relevantStocks.forEach((stock) => {
    totalQuantity += stock.quantity
    totalReserved += stock.reservedQuantity
    totalAvailable += stock.availableQuantity
  })
  return { totalQuantity, totalReserved, totalAvailable }
}

function renderColorSwatch(color: { name: string; hexCode?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-4 w-4 rounded-full border border-gray-300 inline-block"
        style={{ backgroundColor: color.hexCode || "#888" }}
        title={color.name}
      />
      <span className="text-xs sm:text-sm font-medium">{color.name}</span>
    </span>
  )
}

function MatrixSkeleton({ sizes }: { sizes: string[] }) {
  return (
    <TableBody>
      {Array.from({ length: 3 }).map((_, rowIdx) => (
        <TableRow key={rowIdx}>
          <TableCell className="font-medium">
            <div className="h-4 w-20 animate-pulse rounded bg-muted" />
          </TableCell>
          {sizes.map((size) => (
            <TableCell key={size} className="text-center p-1 sm:p-2">
              <div className="mx-auto h-6 w-10 animate-pulse rounded bg-muted" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  )
}

function TableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 4 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 6 }).map((_, j) => (
            <TableCell key={j}>
              <div className="h-4 w-16 animate-pulse rounded bg-muted" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  )
}

function CardsSkeleton() {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-lg border p-3 space-y-3">
          <div className="flex justify-between">
            <div className="h-5 w-24 animate-pulse rounded bg-muted" />
            <div className="h-5 w-12 animate-pulse rounded bg-muted" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="text-center">
                <div className="mx-auto h-4 w-10 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function ProductVariants({ product, dictionary }: ProductVariantsProps) {
  const [activeWarehouseId, setActiveWarehouseId] = React.useState<
    number | undefined
  >(product.selectedWarehouseId)
  const [variants, setVariants] = React.useState<ProductVariantDetail[]>(
    product.variants
  )
  const [isLoading, startTransition] = React.useTransition()

  const handleWarehouseChange = React.useCallback(
    (value: string) => {
      const warehouseId = value === "all" ? undefined : parseInt(value)
      setActiveWarehouseId(warehouseId)

      startTransition(async () => {
        const result = await getProductVariantsByWarehouse(
          product.id,
          warehouseId
        )
        if (result.success && result.variants) {
          setVariants(result.variants as ProductVariantDetail[])
        }
      })
    },
    [product.id]
  )

  const headerRow = (
    <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
      <span className="text-sm font-semibold text-foreground">
        {dictionary.title}
      </span>
      <Select
        value={activeWarehouseId ? activeWarehouseId.toString() : "all"}
        onValueChange={handleWarehouseChange}
      >
        <SelectTrigger className="h-8 w-[200px] bg-background text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All warehouses</SelectItem>
          {product.warehouseScopes.map((warehouse) => (
            <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
              {warehouse.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )

  if (product.variantType === "COLOR_SIZE" && variants.length > 0) {
    const variantsByColor: Record<string, ProductVariantDetail[]> = {}
    const colorMap: Record<string, { name: string; hexCode?: string }> = {}
    const sizeSet = new Set<string>()
    const sizeOrder: Record<string, number> = {}

    variants.forEach((variant) => {
      const v = variant.variant as any
      if (v.color) {
        const colorKey = v.color.name
        if (!variantsByColor[colorKey]) variantsByColor[colorKey] = []
        variantsByColor[colorKey].push(variant)
        colorMap[colorKey] = {
          name: v.color.name,
          hexCode: v.color.hexCode,
        }
      }
      if (v.size) {
        sizeSet.add(v.size.name)
        if (typeof v.size.sortOrder === "number")
          sizeOrder[v.size.name] = v.size.sortOrder
      }
    })

    const allSizes = Array.from(sizeSet).sort(
      (a, b) => (sizeOrder[a] ?? 0) - (sizeOrder[b] ?? 0) || a.localeCompare(b)
    )

    return (
      <Card>
        {headerRow}
        <CardContent className="overflow-x-auto p-0 pb-3">
          <div className="px-2 md:px-4">
            <Table className="border-collapse min-w-full">
              <TableHeader>
                <TableRow className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 border-primary/20">
                  <TableHead className="w-32 sm:w-40 font-bold text-xs sm:text-sm">
                    {dictionary.colorSize}
                  </TableHead>
                  {allSizes.map((size) => (
                    <TableHead
                      key={size}
                      className="text-center font-bold min-w-[70px] sm:min-w-[100px] text-xs sm:text-sm"
                    >
                      {size}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              {isLoading ? (
                <MatrixSkeleton sizes={allSizes} />
              ) : (
                <TableBody>
                  {Object.entries(variantsByColor).map(
                    ([colorName, colorVariants], index) => (
                      <TableRow
                        key={colorName}
                        className={cn(
                          "transition-colors hover:bg-muted/50",
                          index % 2 === 0
                            ? "bg-gradient-to-r from-slate-50/30 to-transparent dark:from-slate-800/30"
                            : "bg-gradient-to-r from-white/50 to-transparent dark:from-slate-900/30"
                        )}
                      >
                        <TableCell className="font-medium align-middle">
                          {renderColorSwatch(colorMap[colorName])}
                        </TableCell>
                        {allSizes.map((size) => {
                          const variant = colorVariants.find((v) => {
                            const vv = v.variant as any
                            return vv.size && vv.size.name === size
                          })
                          if (!variant) {
                            return (
                              <TableCell
                                key={size}
                                className="text-center p-1 sm:p-2"
                              >
                                <span className="text-muted-foreground text-xs sm:text-sm">
                                  —
                                </span>
                              </TableCell>
                            )
                          }
                          const stock = getVariantStockInfo(
                            variant,
                            activeWarehouseId
                          )
                          return (
                            <TableCell
                              key={size}
                              className="text-center p-1 sm:p-2"
                            >
                              <div className="space-y-1">
                                <Badge
                                  variant={
                                    stock.totalAvailable === 0
                                      ? "destructive"
                                      : stock.totalAvailable <= 5
                                        ? "secondary"
                                        : "default"
                                  }
                                  className="text-xs px-2 py-1"
                                >
                                  {stock.totalAvailable}
                                </Badge>
                                {stock.totalReserved > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="text-xxs px-1 py-0.5"
                                  >
                                    R: {stock.totalReserved}
                                  </Badge>
                                )}
                                {variant.sku && (
                                  <div className="text-xxs text-muted-foreground font-mono">
                                    {variant.sku}
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          )
                        })}
                      </TableRow>
                    )
                  )}
                </TableBody>
              )}
            </Table>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (product.variantType === "CUSTOM" && variants.length > 0) {
    return (
      <Card>
        {headerRow}
        <CardContent className="p-0">
          <div className="block md:hidden">
            {isLoading ? (
              <CardsSkeleton />
            ) : (
              <div className="space-y-3 p-4">
                {variants.map((variant) => {
                  const stockInfo = getVariantStockInfo(
                    variant,
                    activeWarehouseId
                  )
                  const v = variant.variant as any
                  const availableText = `${stockInfo.totalAvailable} ${dictionary.available.toLowerCase()}`
                  return (
                    <div
                      key={variant.variantAssignmentId}
                      className="border rounded-lg p-3 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <Badge variant="outline" className="text-xs">
                            {v.customType?.name}:{" "}
                            {v.customValue || dictionary.notAvailable}
                          </Badge>
                          {variant.sku && (
                            <div className="text-xs text-muted-foreground font-mono">
                              {dictionary.sku}: {variant.sku}
                            </div>
                          )}
                        </div>
                        <Badge
                          variant={
                            stockInfo.totalAvailable === 0
                              ? "destructive"
                              : stockInfo.totalAvailable <= 5
                                ? "secondary"
                                : "default"
                          }
                          className="text-xs"
                        >
                          {availableText}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="text-center">
                          <div className="text-muted-foreground">
                            {dictionary.total}
                          </div>
                          <div className="font-medium">
                            {stockInfo.totalQuantity}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-muted-foreground">
                            {dictionary.available}
                          </div>
                          <div
                            className={cn(
                              "font-medium",
                              stockInfo.totalAvailable === 0
                                ? "text-red-600"
                                : stockInfo.totalAvailable <= 5
                                  ? "text-orange-600"
                                  : stockInfo.totalAvailable <= 20
                                    ? "text-blue-600"
                                    : "text-green-600"
                            )}
                          >
                            {stockInfo.totalAvailable}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-muted-foreground">
                            {dictionary.reserved}
                          </div>
                          <div className="font-medium">
                            {stockInfo.totalReserved}
                          </div>
                        </div>
                      </div>
                      {variant.barcode && (
                        <div className="flex items-center gap-2 pt-2 border-t">
                          <DynamicIcon
                            name="Scan"
                            className="h-3 w-3 text-muted-foreground"
                          />
                          <span className="text-xs font-mono text-muted-foreground">
                            {variant.barcode}
                          </span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{dictionary.variant}</TableHead>
                  <TableHead>{dictionary.sku}</TableHead>
                  <TableHead>{dictionary.barcode}</TableHead>
                  <TableHead className="text-right">
                    {dictionary.totalStock}
                  </TableHead>
                  <TableHead className="text-right">
                    {dictionary.available}
                  </TableHead>
                  <TableHead className="text-right">
                    {dictionary.reserved}
                  </TableHead>
                </TableRow>
              </TableHeader>
              {isLoading ? (
                <TableSkeleton />
              ) : (
                <TableBody>
                  {variants.map((variant) => {
                    const stockInfo = getVariantStockInfo(
                      variant,
                      activeWarehouseId
                    )
                    const v = variant.variant as any
                    return (
                      <TableRow key={variant.variantAssignmentId}>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {v.customType?.name}:{" "}
                            {v.customValue || dictionary.notAvailable}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {variant.sku && (
                            <code className="text-xs bg-muted px-1 py-0.5 rounded">
                              {variant.sku}
                            </code>
                          )}
                        </TableCell>
                        <TableCell>
                          {variant.barcode && (
                            <code className="text-xs bg-muted px-1 py-0.5 rounded">
                              {variant.barcode}
                            </code>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {stockInfo.totalQuantity}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={
                              stockInfo.totalAvailable === 0
                                ? "text-red-600"
                                : stockInfo.totalAvailable <= 5
                                  ? "text-orange-600"
                                  : stockInfo.totalAvailable <= 20
                                    ? "text-blue-600"
                                    : "text-green-600"
                            }
                          >
                            {stockInfo.totalAvailable}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {stockInfo.totalReserved}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              )}
            </Table>
          </div>
        </CardContent>
      </Card>
    )
  }

  return null
}
