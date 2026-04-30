"use client"

import { ArrowRightLeft, Calendar, DollarSign, Package, User } from "lucide-react"

import type { PurchaseBatchDetailWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import {
  getPurchaseTransferMovement,
  isPurchaseBatchTransferred,
} from "@/lib/purchase-transfer"
import { formatCurrency, formatDate } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface PurchaseBatchInfoProps {
  batch: PurchaseBatchDetailWithRelations
  dictionary: AdminDashboardDictionary["purchases"]["detail"]["info"]
}

export function PurchaseBatchInfo({
  batch,
  dictionary,
}: PurchaseBatchInfoProps) {
  const totalQuantity = batch.purchases.reduce(
    (sum, purchase) => sum + purchase.quantity,
    0
  )
  const isTransferred = isPurchaseBatchTransferred(batch)
  const transferDestination = batch.purchases[0]
    ? getPurchaseTransferMovement(batch.purchases[0])?.toWarehouse
    : null

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.admin}
          </CardTitle>
          <User className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {batch.admin.firstName} {batch.admin.lastName}
          </div>
          <p className="text-xs text-muted-foreground">{batch.admin.email}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.createdDate}
          </CardTitle>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatDate(batch.createdAt)}
          </div>
          <p className="text-xs text-muted-foreground">
            {new Date(batch.createdAt).toLocaleTimeString()}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.totalPrice}
          </CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatCurrency(batch.totalPrice)}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.totalQuantity}
          </CardTitle>
          <Package className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalQuantity}</div>
          <p className="text-xs text-muted-foreground">
            {dictionary.itemsCount.replace(
              "{count}",
              batch.purchases.length.toString()
            )}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.transferStatus.title}
          </CardTitle>
          <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {isTransferred
              ? dictionary.transferStatus.transferred
              : dictionary.transferStatus.notTransferred}
          </div>
          {isTransferred && transferDestination ? (
            <p className="text-xs text-muted-foreground">
              {dictionary.transferStatus.destination.replace(
                "{warehouse}",
                transferDestination.name
              )}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {batch.notes && (
        <Card className="md:col-span-2 lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              {dictionary.notes}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{batch.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
