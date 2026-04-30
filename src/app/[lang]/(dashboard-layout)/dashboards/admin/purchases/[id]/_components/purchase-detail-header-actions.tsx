"use client"

import * as React from "react"

import type { Warehouse as TransferWarehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/types"
import type { PurchaseBatchDetailWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { isPurchaseBatchTransferred } from "@/lib/purchase-transfer"

import { Button } from "@/components/ui/button"
import { PurchaseBatchTransferDialog } from "../../_components/purchase-batch-transfer-dialog"

interface PurchaseDetailHeaderActionsProps {
  batch: PurchaseBatchDetailWithRelations
  warehouses: TransferWarehouse[]
  dictionary: AdminDashboardDictionary["purchases"]["list"]["table"]
}

export function PurchaseDetailHeaderActions({
  batch,
  warehouses,
  dictionary,
}: PurchaseDetailHeaderActionsProps) {
  const [open, setOpen] = React.useState(false)
  const isTransferred = isPurchaseBatchTransferred(batch)

  if (warehouses.length === 0 || isTransferred) {
    return null
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        {dictionary.actions.transferStock}
      </Button>
      <PurchaseBatchTransferDialog
        batch={batch}
        warehouses={warehouses}
        open={open}
        onOpenChange={setOpen}
        dictionary={dictionary.transferDialog}
      />
    </>
  )
}
