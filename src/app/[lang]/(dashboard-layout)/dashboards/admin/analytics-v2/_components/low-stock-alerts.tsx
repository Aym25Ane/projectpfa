"use client"

import { AlertTriangle, Package } from "lucide-react"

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

interface LowStockAlertsProps {
  data: ProductData[]
}

export function LowStockAlerts({ data }: LowStockAlertsProps) {
  // Sort by current stock ascending (most critical first)
  const sortedData = [...data].sort((a, b) => a.currentStock - b.currentStock)

  return (
    <Card className="border-[hsl(var(--chart-5))]/20 bg-[hsl(var(--chart-5))]/5">
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-5 text-[hsl(var(--chart-5))]" />
          <div>
            <CardTitle className="text-[hsl(var(--chart-5))]">
              Low Stock Alerts
            </CardTitle>
            <CardDescription>
              {data.length} products need restocking
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {sortedData.map((product) => (
          <div
            key={product.id}
            className="flex items-center justify-between rounded-lg border bg-card p-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-md bg-muted">
                <Package className="size-5 text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium line-clamp-1">{product.name}</p>
                <p className="text-xs text-muted-foreground">
                  {product.sku} | {product.variants} variants
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge
                variant="destructive"
                className={cn(
                  "font-mono",
                  product.currentStock === 0 && "animate-pulse"
                )}
              >
                {product.currentStock === 0
                  ? "Out of Stock"
                  : `${product.currentStock} left`}
              </Badge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
