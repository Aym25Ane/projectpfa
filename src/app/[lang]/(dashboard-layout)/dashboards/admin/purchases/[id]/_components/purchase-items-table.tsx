"use client"

import type { PurchaseBatchDetailWithRelations } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface PurchaseItemsTableProps {
  batch: PurchaseBatchDetailWithRelations
}

export function PurchaseItemsTable({ batch }: PurchaseItemsTableProps) {
  const getVariantDisplay = (
    purchase: PurchaseBatchDetailWithRelations["purchases"][0]
  ) => {
    if (!purchase.productVariantAssignment) return "No variant"

    const { productVariant } = purchase.productVariantAssignment
    const parts: string[] = []

    if (productVariant.color) {
      parts.push(productVariant.color.name)
    }

    if (productVariant.size) {
      parts.push(productVariant.size.name)
    }

    if (productVariant.customType) {
      parts.push(productVariant.customType.name)
    }

    return parts.length > 0 ? parts.join(" / ") : "Standard"
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING":
        return "secondary"
      case "CONFIRMED":
        return "default"
      case "CANCELLED":
        return "destructive"
      default:
        return "secondary"
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Purchase Items ({batch.purchases.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Variant</TableHead>
              <TableHead className="text-center">Quantity</TableHead>
              <TableHead className="text-center">Remaining</TableHead>
              <TableHead className="text-right">Unit Price</TableHead>
              <TableHead className="text-right">Total Price</TableHead>
              <TableHead className="text-center">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batch.purchases.map((purchase) => (
              <TableRow key={purchase.id}>
                <TableCell className="font-medium">
                  {purchase.product.name}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{purchase.product.code}</Badge>
                </TableCell>
                <TableCell>{getVariantDisplay(purchase)}</TableCell>
                <TableCell className="text-center">
                  <Badge>{purchase.quantity}</Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="secondary">
                    {purchase.remainingQuantity}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(purchase.totalPrice / purchase.quantity)}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(purchase.totalPrice)}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={getStatusColor(purchase.status)}>
                    {purchase.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
