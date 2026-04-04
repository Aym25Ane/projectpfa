"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { ProductVariantDetail, ProductVariantsProps } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

interface ExtendedProductVariantsProps extends ProductVariantsProps {
  dictionary: SellerDashboardDictionary["inventory"]["productDetail"]["variants"]
  locale: LocaleType
}

export function ProductVariants({
  product,
  dictionary,
  scopeLabel,
  allWarehousesLabel = "All Warehouses",
  warehousePrefix = "Warehouse",
  selectorLabel = "Scope",
}: ExtendedProductVariantsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const activeWarehouseId = product.selectedWarehouseId

  const currentScopeLabel =
    scopeLabel ||
    (activeWarehouseId
      ? `${warehousePrefix}: ${product.selectedWarehouseName ?? "Selected"}`
      : allWarehousesLabel)

  const handleScopeChange = React.useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString())

      if (value === "all") {
        params.delete("warehouseId")
      } else {
        params.set("warehouseId", value)
      }

      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    },
    [pathname, router, searchParams]
  )

  const renderScopeSelector = () => (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="text-xs text-muted-foreground">{selectorLabel}</label>
      <Select
        value={activeWarehouseId ? activeWarehouseId.toString() : "all"}
        onValueChange={handleScopeChange}
      >
        <SelectTrigger className="h-9 w-full bg-background sm:w-[260px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allWarehousesLabel}</SelectItem>
          {product.warehouseScopes.map((warehouse) => (
            <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
              {warehouse.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )

  // Helper: get stock info for a variant
  const getVariantStockInfo = (variant: ProductVariantDetail) => {
    let totalQuantity = 0
    let totalReserved = 0
    let totalAvailable = 0
    const relevantStocks = activeWarehouseId
      ? variant.stocks.filter(
          (stock) => stock.warehouseId === activeWarehouseId
        )
      : variant.stocks
    relevantStocks.forEach((stock) => {
      totalQuantity += stock.quantity
      totalReserved += stock.reservedQuantity
      totalAvailable += stock.availableQuantity
    })
    return { totalQuantity, totalReserved, totalAvailable }
  }

  // Helper: color swatch
  const renderColorSwatch = (color: { name: string; hexCode?: string }) => (
    <span className="inline-flex items-center gap-1">
      <span
        className="w-4 h-4 rounded-full border border-gray-300 inline-block"
        style={{ backgroundColor: color.hexCode || "#888" }}
        title={color.name}
      />
      <span className="text-xs sm:text-sm font-medium">{color.name}</span>
    </span>
  )

  // Only show matrix for COLOR_SIZE
  if (product.variantType === "COLOR_SIZE" && product.variants.length > 0) {
    // Group variants by color, collect all unique sizes
    const variantsByColor: Record<string, ProductVariantDetail[]> = {}
    const colorMap: Record<string, { name: string; hexCode?: string }> = {}
    const sizeSet = new Set<string>()
    const sizeOrder: Record<string, number> = {}

    product.variants.forEach((variant) => {
      const v = variant.variant as any
      if (v.color) {
        const colorKey = v.color.name
        if (!variantsByColor[colorKey]) variantsByColor[colorKey] = []
        variantsByColor[colorKey].push(variant)
        colorMap[colorKey] = { name: v.color.name, hexCode: v.color.hexCode }
      }
      if (v.size) {
        sizeSet.add(v.size.name)
        if (typeof v.size.sortOrder === "number")
          sizeOrder[v.size.name] = v.size.sortOrder
      }
    })
    // Sort sizes by sortOrder or name
    const allSizes = Array.from(sizeSet).sort(
      (a, b) => (sizeOrder[a] ?? 0) - (sizeOrder[b] ?? 0) || a.localeCompare(b)
    )

    return (
      <Card className="bg-gradient-to-br from-slate-50 to-slate-100/50 dark:from-slate-800 dark:to-slate-900/50 border-slate-200/80 dark:border-slate-700/80 shadow-sm">
        <CardHeader className="pb-3">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <DynamicIcon name="Grid3x3" className="h-4 w-4" />
                {dictionary.title}
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {dictionary.variantsCount.replace(
                  "{count}",
                  product.variants.length.toString()
                )}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {currentScopeLabel}
              </Badge>
            </div>

            {renderScopeSelector()}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <div className="p-2 md:p-4">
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
              <TableBody>
                {Object.entries(variantsByColor).map(
                  ([colorName, variants], index) => (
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
                        const variant = variants.find((v) => {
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
                        const stock = getVariantStockInfo(variant)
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
            </Table>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Fallback: show as cards/table for CUSTOM or NONE
  if (product.variantType === "CUSTOM" && product.variants.length > 0) {
    return (
      <Card className="bg-gradient-to-br from-slate-50 to-slate-100/50 dark:from-slate-800 dark:to-slate-900/50 border-slate-200/80 dark:border-slate-700/80 shadow-sm">
        <CardHeader className="pb-3">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <DynamicIcon name="Grid3x3" className="h-4 w-4" />
                {dictionary.title}
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {dictionary.variantsCount.replace(
                  "{count}",
                  product.variants.length.toString()
                )}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {currentScopeLabel}
              </Badge>
            </div>

            {renderScopeSelector()}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="block md:hidden space-y-3 p-4">
            {product.variants.map((variant) => {
              const stockInfo = getVariantStockInfo(variant)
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
              <TableBody>
                {product.variants.map((variant) => {
                  const stockInfo = getVariantStockInfo(variant)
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
            </Table>
          </div>
        </CardContent>
      </Card>
    )
  }

  // No variants or NONE: show nothing
  return null
}
