"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightLeft, Eye, MoreHorizontal } from "lucide-react"

import type { Warehouse as TransferWarehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/types"
import type { PurchaseBatchWithRelations } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { localizeHrefForCurrentPathname } from "@/lib/i18n"
import {
  isPurchaseBatchPartiallyTransferred,
  isPurchaseBatchTransferred,
} from "@/lib/purchase-transfer"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PurchaseBatchTransferDialog } from "./purchase-batch-transfer-dialog"

interface PurchaseBatchActionsProps {
  batch: PurchaseBatchWithRelations
  warehouses: TransferWarehouse[]
  dictionary: AdminDashboardDictionary["purchases"]["list"]["table"]
}

export function PurchaseBatchActions({
  batch,
  warehouses,
  dictionary,
}: PurchaseBatchActionsProps) {
  const [open, setOpen] = React.useState(false)
  const [showDropdown, setShowDropdown] = React.useState(false)
  const isTransferred = isPurchaseBatchTransferred(batch)
  const isPartiallyTransferred = isPurchaseBatchPartiallyTransferred(batch)
  const canTransfer =
    warehouses.length > 0 && (!isTransferred || isPartiallyTransferred)

  const handleTransferSelect = React.useCallback(() => {
    setShowDropdown(false)
    requestAnimationFrame(() => {
      setOpen(true)
    })
  }, [])

  return (
    <>
      <DropdownMenu open={showDropdown} onOpenChange={setShowDropdown}>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={dictionary.actions.openMenu}
            variant="ghost"
            className="flex size-8 p-0 data-[state=open]:bg-muted"
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem asChild>
            <Link
              href={localizeHrefForCurrentPathname(
                `/dashboards/admin/purchases/${batch.id}`
              )}
            >
              <Eye className="mr-2 size-4" />
              {dictionary.actions.viewDetails}
            </Link>
          </DropdownMenuItem>
          {canTransfer && (
            <DropdownMenuItem onSelect={handleTransferSelect}>
              <ArrowRightLeft className="mr-2 size-4" />
              {dictionary.actions.transferStock}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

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
