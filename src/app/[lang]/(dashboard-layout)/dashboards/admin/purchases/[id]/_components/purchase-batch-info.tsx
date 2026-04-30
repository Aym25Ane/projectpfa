"use client"

import { ArrowRightLeft, Calendar, DollarSign, Package, User } from "lucide-react"

import type { PurchaseBatchDetailWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import {
  getPurchaseRemainingQuantity,
  getPurchaseTransferredQuantity,
  getPurchaseTransferMovement,
  isPurchaseBatchPartiallyTransferred,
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
  const totalRemainingQuantity = batch.purchases.reduce(
    (sum, purchase) => sum + getPurchaseRemainingQuantity(purchase),
    0
  )
  const totalTransferredQuantity = batch.purchases.reduce(
    (sum, purchase) => sum + getPurchaseTransferredQuantity(purchase),
    0
  )
  const isTransferred = isPurchaseBatchTransferred(batch)
  const isPartiallyTransferred = isPurchaseBatchPartiallyTransferred(batch)
  const transferDestination = batch.purchases[0]
    ? getPurchaseTransferMovement(batch.purchases[0])?.toWarehouse
    : null

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Card className="min-w-0">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.admin}
          </CardTitle>
          <User className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="truncate text-xl font-bold sm:text-2xl">
            {batch.admin.firstName} {batch.admin.lastName}
          </div>
          <p className="truncate text-xs text-muted-foreground">{batch.admin.email}</p>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.createdDate}
          </CardTitle>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="text-xl font-bold sm:text-2xl">
            {formatDate(batch.createdAt)}
          </div>
          <p className="text-xs text-muted-foreground">
            {new Date(batch.createdAt).toLocaleTimeString()}
          </p>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.totalPrice}
          </CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="break-words text-xl font-bold sm:text-2xl">
            {formatCurrency(batch.totalPrice)}
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.totalQuantity}
          </CardTitle>
          <Package className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="text-xl font-bold sm:text-2xl">{totalQuantity}</div>
          <p className="text-xs text-muted-foreground">
            {dictionary.itemsCount.replace(
              "{count}",
              batch.purchases.length.toString()
            )}
          </p>
        </CardContent>
      </Card>

      <Card className="min-w-0 sm:col-span-2 xl:col-span-1">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {dictionary.transferStatus.title}
          </CardTitle>
          <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="text-xl font-bold sm:text-2xl">
            {isTransferred
              ? dictionary.transferStatus.transferred
              : isPartiallyTransferred
                ? dictionary.transferStatus.partiallyTransferred
                : dictionary.transferStatus.notTransferred}
          </div>
          <p className="text-xs text-muted-foreground">
            {dictionary.transferStatus.quantities
              .replace("{transferred}", totalTransferredQuantity.toString())
              .replace("{remaining}", totalRemainingQuantity.toString())}
          </p>
          {(isTransferred || isPartiallyTransferred) && transferDestination ? (
            <p className="break-words text-xs text-muted-foreground">
              {dictionary.transferStatus.destination.replace(
                "{warehouse}",
                transferDestination.name
              )}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {batch.notes && (
        <Card className="min-w-0 sm:col-span-2 xl:col-span-5">
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              {dictionary.notes}
            </CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            <p className="break-words text-sm text-muted-foreground">{batch.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
