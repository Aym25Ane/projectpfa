"use client"

import type { PurchaseBatchDetailWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { getPurchaseTransferMovement, isPurchaseTransferred } from "@/lib/purchase-transfer"
import { formatCurrency, formatDate } from "@/lib/utils"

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
  dictionary: AdminDashboardDictionary["purchases"]["detail"]["items"]
}

export function PurchaseItemsTable({
  batch,
  dictionary,
}: PurchaseItemsTableProps) {
  const getVariantDisplay = (
    purchase: PurchaseBatchDetailWithRelations["purchases"][0]
  ) => {
    if (!purchase.productVariantAssignment) return dictionary.variant.noVariant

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

    return parts.length > 0 ? parts.join(" / ") : dictionary.variant.standard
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
        <CardTitle>
          {dictionary.title.replace(
            "{count}",
            batch.purchases.length.toString()
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{dictionary.columns.product}</TableHead>
              <TableHead>{dictionary.columns.code}</TableHead>
              <TableHead>{dictionary.columns.variant}</TableHead>
              <TableHead className="text-center">
                {dictionary.columns.quantity}
              </TableHead>
              <TableHead className="text-center">
                {dictionary.columns.remaining}
              </TableHead>
              <TableHead>{dictionary.columns.transferredTo}</TableHead>
              <TableHead>{dictionary.columns.transferredAt}</TableHead>
              <TableHead className="text-right">
                {dictionary.columns.unitPrice}
              </TableHead>
              <TableHead className="text-right">
                {dictionary.columns.totalPrice}
              </TableHead>
              <TableHead className="text-center">
                {dictionary.columns.status}
              </TableHead>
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
                <TableCell>
                  {isPurchaseTransferred(purchase) ? (
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {getPurchaseTransferMovement(purchase)?.toWarehouse?.name ??
                          dictionary.transfer.notAvailable}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {dictionary.transfer.transferred}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">
                      {dictionary.transfer.notTransferred}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {isPurchaseTransferred(purchase) ? (
                    <span className="text-sm">
                      {formatDate(
                        getPurchaseTransferMovement(purchase)?.createdAt ??
                          purchase.createdAt
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      {dictionary.transfer.notAvailable}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(purchase.totalPrice / purchase.quantity)}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(purchase.totalPrice)}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={getStatusColor(purchase.status)}>
                    {dictionary.statuses[purchase.status] ?? purchase.status}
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
