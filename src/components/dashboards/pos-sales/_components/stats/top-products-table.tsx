"use client"

import type { TopProduct } from "../../_lib/types"

import { formatCurrency } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface TopProductsTableProps {
  products: TopProduct[]
  title: string
  emptyLabel: string
  productLabel: string
  qtyLabel: string
  revenueLabel: string
}

export function TopProductsTable({
  products,
  title,
  emptyLabel,
  productLabel,
  qtyLabel,
  revenueLabel,
}: TopProductsTableProps) {
  if (products.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center">
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        </CardContent>
      </Card>
    )
  }

  const maxRevenue = Math.max(...products.map((p) => p.totalRevenue))

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40%]">{productLabel}</TableHead>
              <TableHead className="text-center">{qtyLabel}</TableHead>
              <TableHead className="text-right">{revenueLabel}</TableHead>
              <TableHead className="w-[100px] hidden sm:table-cell"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product, index) => (
              <TableRow key={`${product.sku}-${index}`}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium text-sm line-clamp-1">
                      {product.productName}
                    </span>
                    {product.variantName && (
                      <span className="text-xs text-muted-foreground">
                        {product.variantName}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-center font-medium">
                  {product.totalQuantity}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(product.totalRevenue)}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{
                        width: `${(product.totalRevenue / maxRevenue) * 100}%`,
                      }}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
