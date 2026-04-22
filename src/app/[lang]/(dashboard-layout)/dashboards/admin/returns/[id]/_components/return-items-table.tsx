"use client"

import type { ReturnBatchDetailWithRelations } from "../types"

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

interface ReturnItemsTableProps {
  batch: ReturnBatchDetailWithRelations
}

export function ReturnItemsTable({ batch }: ReturnItemsTableProps) {
  const getVariantDisplay = (
    returnItem: ReturnBatchDetailWithRelations["returns"][0]
  ) => {
    const { purchase } = returnItem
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
      case "PROCESSED":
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
        <CardTitle>Return Items ({batch.returns.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Variant</TableHead>
              <TableHead>Purchase ID</TableHead>
              <TableHead className="text-center">Returned Qty</TableHead>
              <TableHead className="text-right">Unit Price</TableHead>
              <TableHead className="text-right">Total Value</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-center">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batch.returns.map((returnItem) => (
              <TableRow key={returnItem.id}>
                <TableCell className="font-medium">
                  {returnItem.purchase.product.name}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {returnItem.purchase.product.code}
                  </Badge>
                </TableCell>
                <TableCell>{getVariantDisplay(returnItem)}</TableCell>
                <TableCell>
                  <Badge variant="secondary">#{returnItem.purchase.id}</Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge>{returnItem.quantity}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(
                    returnItem.purchase.totalPrice /
                      returnItem.purchase.quantity
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(
                    (returnItem.purchase.totalPrice /
                      returnItem.purchase.quantity) *
                      returnItem.quantity
                  )}
                </TableCell>
                <TableCell>
                  {returnItem.reason ? (
                    <Badge variant="outline" className="text-xs">
                      {returnItem.reason}
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      No reason
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={getStatusColor(returnItem.status)}>
                    {returnItem.status}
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
