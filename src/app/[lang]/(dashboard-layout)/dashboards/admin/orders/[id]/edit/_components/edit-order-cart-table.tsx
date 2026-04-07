"use client"

import * as React from "react"
import Image from "next/image"
import { Minus, Plus, Trash2 } from "lucide-react"

import type { EditOrderCartItem } from "../types"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface EditOrderCartTableProps {
  items: EditOrderCartItem[]
  onUpdateQuantity: (itemId: string, quantity: number) => void
  onUpdatePrice: (itemId: string, price: number) => void
  onRemoveItem: (itemId: string) => void
  dictionary?: {
    emptyState?: string
    headers?: {
      product?: string
      variant?: string
      price?: string
      quantity?: string
      total?: string
      status?: string
      actions?: string
    }
    original?: string
    available?: string
    badges?: {
      existing?: string
      new?: string
      modified?: string
    }
    summary?: {
      total?: string
      value?: string
    }
  }
}

export function EditOrderCartTable({
  items,
  onUpdateQuantity,
  onUpdatePrice,
  onRemoveItem,
  dictionary,
}: EditOrderCartTableProps) {
  const activeItems = items.filter((item) => !item.isRemoved)

  if (activeItems.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>
          {dictionary?.emptyState ??
            "No items in cart. Add products using the scanner or manual selection."}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{dictionary?.headers?.product ?? "Product"}</TableHead>
            <TableHead>{dictionary?.headers?.variant ?? "Variant"}</TableHead>
            <TableHead>{dictionary?.headers?.price ?? "Price"}</TableHead>
            <TableHead>{dictionary?.headers?.quantity ?? "Quantity"}</TableHead>
            <TableHead>{dictionary?.headers?.total ?? "Total"}</TableHead>
            <TableHead>{dictionary?.headers?.status ?? "Status"}</TableHead>
            <TableHead className="w-[100px]">
              {dictionary?.headers?.actions ?? "Actions"}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {activeItems.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  {item.imageUrl && (
                    <Image
                      src={item.imageUrl}
                      alt={item.productName}
                      width={10}
                      height={10}
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  )}
                  <div>
                    <p className="font-medium">{item.productName}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.productCode}
                    </p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="text-sm">{item.variantDetails}</span>
              </TableCell>
              <TableCell>
                <div className="space-y-1">
                  <Input
                    type="number"
                    value={item.customPrice}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0
                      if (value >= 0) {
                        onUpdatePrice(item.id, value)
                      }
                    }}
                    className="w-20 text-center"
                    min={0}
                    step={0.01}
                    placeholder="0.00"
                  />
                  {item.customPrice !== item.sellingPrice && (
                    <p className="text-xs text-muted-foreground">
                      {dictionary?.original?.replace(
                        "{price}",
                        formatPrice(item.sellingPrice)
                      ) ?? `Original: ${formatPrice(item.sellingPrice)}`}
                    </p>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))
                    }
                    disabled={item.quantity <= 1}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <Input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => {
                      const value = parseInt(e.target.value) || 1
                      onUpdateQuantity(
                        item.id,
                        Math.max(1, Math.min(value, item.availableStock))
                      )
                    }}
                    className="w-16 text-center"
                    min={1}
                    max={item.availableStock}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onUpdateQuantity(
                        item.id,
                        Math.min(item.availableStock, item.quantity + 1)
                      )
                    }
                    disabled={item.quantity >= item.availableStock}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dictionary?.available?.replace(
                    "{count}",
                    String(item.availableStock)
                  ) ?? `Available: ${item.availableStock}`}
                </p>
              </TableCell>
              <TableCell>
                <span className="font-medium">
                  {formatPrice(item.customPrice * item.quantity)}
                </span>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <Badge
                    variant={item.isExisting ? "secondary" : "default"}
                    className="text-xs"
                  >
                    {item.isExisting
                      ? (dictionary?.badges?.existing ?? "Existing")
                      : (dictionary?.badges?.new ?? "New")}
                  </Badge>
                  {item.isModified && (
                    <Badge variant="outline" className="text-xs text-amber-600">
                      {dictionary?.badges?.modified ?? "Modified"}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRemoveItem(item.id)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* Summary */}
      <div className="text-right text-sm text-muted-foreground">
        {dictionary?.summary?.total?.replace(
          "{count}",
          String(activeItems.reduce((sum, item) => sum + item.quantity, 0))
        ) ??
          `Total: ${activeItems.reduce((sum, item) => sum + item.quantity, 0)} items`}{" "}
        •
        {dictionary?.summary?.value?.replace(
          "{amount}",
          formatPrice(
            activeItems.reduce(
              (sum, item) => sum + item.customPrice * item.quantity,
              0
            )
          )
        ) ??
          `Value: ${formatPrice(activeItems.reduce((sum, item) => sum + item.customPrice * item.quantity, 0))}`}
      </div>
    </div>
  )
}
