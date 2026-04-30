"use client"

import * as React from "react"

import type { PurchaseBatchDetailWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"
import type { Warehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/types"

import {
  getPurchaseTransferMovement,
  getPurchaseTransferWarehouses,
  isPurchaseFullyTransferred,
  isPurchasePartiallyTransferred,
  isPurchaseTransferred,
} from "@/lib/purchase-transfer"
import { formatCurrency, formatDate } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PurchaseBatchTransferDialog } from "../../_components/purchase-batch-transfer-dialog"

interface PurchaseItemsTableProps {
  batch: PurchaseBatchDetailWithRelations
  dictionary: AdminDashboardDictionary["purchases"]["detail"]["items"]
  transferDictionary: AdminDashboardDictionary["purchases"]["list"]["table"]["transferDialog"]
  warehouses: Warehouse[]
}

export function PurchaseItemsTable({
  batch,
  dictionary,
  transferDictionary,
  warehouses,
}: PurchaseItemsTableProps) {
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set())
  const [quantities, setQuantities] = React.useState<Record<number, string>>({})
  const [open, setOpen] = React.useState(false)

  const transferablePurchases = React.useMemo(
    () => batch.purchases.filter((purchase) => purchase.remainingQuantity > 0),
    [batch.purchases]
  )

  const selectedPurchases = React.useMemo(
    () =>
      batch.purchases.filter(
        (purchase) =>
          selectedIds.has(purchase.id) && purchase.remainingQuantity > 0
      ),
    [batch.purchases, selectedIds]
  )

  const selectedLineStates = React.useMemo(
    () =>
      selectedPurchases
        .map((purchase) => {
          const rawValue = quantities[purchase.id]
          const fallback = purchase.remainingQuantity
          const parsed = rawValue?.trim() ? Number(rawValue) : fallback
          const quantity = Number.isFinite(parsed) ? parsed : NaN
          const isInteger = Number.isInteger(quantity)
          const isAboveMin = quantity >= 1
          const isWithinRemaining = quantity <= purchase.remainingQuantity
          const isValid =
            Number.isFinite(quantity) &&
            isInteger &&
            isAboveMin &&
            isWithinRemaining

          return {
            purchaseId: purchase.id,
            rawValue: rawValue ?? fallback.toString(),
            quantity: isValid ? quantity : 0,
            remainingQuantity: purchase.remainingQuantity,
            isValid,
          }
        }),
    [quantities, selectedPurchases]
  )

  const selectedLines = React.useMemo(
    () =>
      selectedLineStates
        .filter((line) => line.isValid)
        .map((line) => ({
          purchaseId: line.purchaseId,
          quantity: line.quantity,
        })),
    [selectedLineStates]
  )

  const selectedQuantity = selectedLines.reduce(
    (sum, line) => sum + line.quantity,
    0
  )
  const hasInvalidSelection = selectedLineStates.some((line) => !line.isValid)

  const allTransferableSelected =
    transferablePurchases.length > 0 &&
    transferablePurchases.every((purchase) => selectedIds.has(purchase.id))

  const someTransferableSelected =
    transferablePurchases.some((purchase) => selectedIds.has(purchase.id)) &&
    !allTransferableSelected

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

  const togglePurchaseSelection = (purchaseId: number, remainingQuantity: number) => {
    setSelectedIds((current) => {
      const next = new Set(current)

      if (next.has(purchaseId)) {
        next.delete(purchaseId)
      } else {
        next.add(purchaseId)
        setQuantities((existing) => ({
          ...existing,
          [purchaseId]:
            existing[purchaseId] ?? Math.max(remainingQuantity, 0).toString(),
        }))
      }

      return next
    })
  }

  const toggleAllTransferable = () => {
    if (allTransferableSelected) {
      setSelectedIds(new Set())
      return
    }

    setSelectedIds(new Set(transferablePurchases.map((purchase) => purchase.id)))
    setQuantities((current) => ({
      ...current,
      ...Object.fromEntries(
        transferablePurchases.map((purchase) => [
          purchase.id,
          current[purchase.id] ?? purchase.remainingQuantity.toString(),
        ])
      ),
    }))
  }

  const updateQuantity = (purchaseId: number, value: string) => {
    setQuantities((current) => ({
      ...current,
      [purchaseId]: value,
    }))
  }

  return (
    <>
      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base sm:text-lg">
              {dictionary.title.replace(
                "{count}",
                batch.purchases.length.toString()
              )}
            </CardTitle>
            {selectedPurchases.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  {dictionary.selection.selectedRows.replace(
                    "{count}",
                    selectedPurchases.length.toString()
                  )}
                </Badge>
                <Badge variant="secondary">
                  {dictionary.selection.selectedQuantity.replace(
                    "{count}",
                    selectedQuantity.toString()
                  )}
                </Badge>
              </div>
            ) : null}
          </div>

          {selectedPurchases.length > 0 ? (
            <div className="flex flex-col gap-3 rounded-md border bg-muted/30 p-3 sm:p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-medium">
                  {dictionary.selection.transferReady}
                </div>
                <div className="text-sm text-muted-foreground">
                  {dictionary.selection.transferHint
                    .replace("{rows}", selectedPurchases.length.toString())
                    .replace("{quantity}", selectedQuantity.toString())}
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setSelectedIds(new Set())}
                >
                  {dictionary.selection.clear}
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => setOpen(true)}
                  disabled={hasInvalidSelection || selectedLines.length === 0}
                >
                  {dictionary.selection.transfer}
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground">
              {dictionary.selection.empty}
            </div>
          )}
        </CardHeader>
        <CardContent className="px-0 sm:px-6">
          <div className="overflow-x-auto">
            <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <Checkbox
                    checked={
                      allTransferableSelected ||
                      (someTransferableSelected && "indeterminate")
                    }
                    onCheckedChange={toggleAllTransferable}
                    aria-label={dictionary.columns.selectAll}
                  />
                </TableHead>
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
              {batch.purchases.map((purchase) => {
                const isSelected = selectedIds.has(purchase.id)
                const isTransferable = purchase.remainingQuantity > 0
                const selectedLineState = selectedLineStates.find(
                  (line) => line.purchaseId === purchase.id
                )

                return (
                  <React.Fragment key={purchase.id}>
                    <TableRow data-state={isSelected ? "selected" : undefined}>
                      <TableCell>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() =>
                            togglePurchaseSelection(
                              purchase.id,
                              purchase.remainingQuantity
                            )
                          }
                          aria-label={dictionary.columns.selectRow}
                          disabled={!isTransferable}
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        <div className="flex flex-col gap-1">
                          <span>{purchase.product.name}</span>
                          {isPurchasePartiallyTransferred(purchase) ? (
                            <Badge variant="secondary" className="w-fit text-xs">
                              {dictionary.transfer.partiallyTransferred}
                            </Badge>
                          ) : isPurchaseFullyTransferred(purchase) ? (
                            <Badge variant="secondary" className="w-fit text-xs">
                              {dictionary.transfer.transferred}
                            </Badge>
                          ) : null}
                        </div>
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
                              {(() => {
                                const transferWarehouses =
                                  getPurchaseTransferWarehouses(purchase)
                                if (transferWarehouses.length === 0) {
                                  return dictionary.transfer.notAvailable
                                }

                                if (transferWarehouses.length === 1) {
                                  return transferWarehouses[0].name
                                }

                                return dictionary.transfer.multipleWarehouses
                              })()}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {isPurchaseFullyTransferred(purchase)
                                ? dictionary.transfer.transferred
                                : dictionary.transfer.partiallyTransferred}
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

                    {isSelected ? (
                      <TableRow className="bg-muted/20">
                        <TableCell />
                        <TableCell colSpan={10}>
                          <div className="grid gap-3 md:grid-cols-[12rem_minmax(0,1fr)] md:items-center">
                            <div className="text-sm font-medium">
                              {dictionary.selection.transferQty}
                            </div>
                            <div className="flex items-center gap-3">
                              <Input
                                type="number"
                                min="1"
                                max={purchase.remainingQuantity}
                                step="1"
                                inputMode="numeric"
                                className="w-28"
                                value={selectedLineState?.rawValue ?? ""}
                                onChange={(event) =>
                                  updateQuantity(purchase.id, event.target.value)
                                }
                                aria-invalid={selectedLineState?.isValid === false}
                              />
                              <div className="space-y-1">
                                <span className="text-sm text-muted-foreground">
                                  {dictionary.selection.maxQty.replace(
                                    "{count}",
                                    purchase.remainingQuantity.toString()
                                  )}
                                </span>
                                {selectedLineState?.isValid === false ? (
                                  <p className="text-xs text-destructive">
                                    {dictionary.selection.invalidQty.replace(
                                      "{count}",
                                      purchase.remainingQuantity.toString()
                                    )}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </React.Fragment>
                )
              })}
            </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <PurchaseBatchTransferDialog
        batch={batch}
        warehouses={warehouses}
        open={open}
        onOpenChange={setOpen}
        dictionary={transferDictionary}
        lines={selectedLines}
      />
    </>
  )
}
