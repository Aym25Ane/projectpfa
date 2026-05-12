"use client"

import { Package, TrendingUp } from "lucide-react"

import type { ProductData } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface TopProductsTableProps {
  data: ProductData[]
  title?: string
  description?: string
}

export function TopProductsTable({
  data,
  title = "Top Selling Products",
  description = "Best performing products by sales volume",
}: TopProductsTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingUp className="size-5 text-muted-foreground" />
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Sold</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead className="text-right">Return Rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((product, index) => (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 items-center justify-center rounded-md bg-muted text-xs font-semibold">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium line-clamp-1">{product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {product.sku} | {product.category}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right font-medium">
                  {product.totalSold.toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  {new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "MAD",
                    maximumFractionDigits: 0,
                  }).format(product.revenue)}
                </TableCell>
                <TableCell className="text-right">
                  <Badge
                    variant={product.currentStock <= 10 ? "destructive" : "secondary"}
                    className="font-mono"
                  >
                    {product.currentStock}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <span
                    className={cn(
                      "text-sm",
                      product.returnRate > 10
                        ? "text-[hsl(var(--chart-5))]"
                        : product.returnRate > 5
                          ? "text-[hsl(var(--chart-3))]"
                          : "text-muted-foreground"
                    )}
                  >
                    {product.returnRate.toFixed(1)}%
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
