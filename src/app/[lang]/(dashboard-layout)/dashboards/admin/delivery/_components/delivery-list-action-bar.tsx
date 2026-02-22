"use client"

import * as React from "react"
import { createDeliveryNoteBL } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import { Download, ExternalLink, FileText, Loader2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { DeliveryOrderRow } from "./delivery-table-columns"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"

interface DeliveryListActionBarProps {
  table: Table<DeliveryOrderRow>
}

export function DeliveryListActionBar({ table }: DeliveryListActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [lastBL, setLastBL] = React.useState<{
    ref: string
    pdfUrls: {
      standard: string
      labelsA4: string
      labels10x10: string
    }
  } | null>(null)

  // Check if all selected rows are NEW_PARCEL status
  const allNewParcel = rows.every(
    (row) => row.original.currentInternalStatus === "NEW_PARCEL"
  )

  // Check if any selected rows already have a BL
  const hasExistingBL = rows.some((row) => row.original.deliveryNoteRef)

  // Check if all rows belong to same company
  const companies = new Set(rows.map((row) => row.original.company?.id))
  const sameCompany = companies.size <= 1

  const canCreateBL =
    allNewParcel && !hasExistingBL && sameCompany && rows.length > 0

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <div className="flex items-center gap-2">
        <PermissionGate permission="delivery:manage">
          <Button
            variant="default"
            size="sm"
            disabled={isPending || !canCreateBL}
            onClick={() => {
              setLastBL(null)
              startTransition(async () => {
                const ids = rows.map((row) => row.original.id)
                const result = await createDeliveryNoteBL({
                  deliveryOrderIds: ids,
                })

                if (!result.success) {
                  toast.error(result.error ?? "Failed to create BL")
                  return
                }

                const { deliveryNoteRef, pdfUrls, count } = result.data!

                setLastBL({ ref: deliveryNoteRef, pdfUrls })
                toast.success(
                  `BL ${deliveryNoteRef} created with ${count} parcel(s)`,
                  {
                    action: {
                      label: "Download PDF",
                      onClick: () => window.open(pdfUrls.standard, "_blank"),
                    },
                    duration: 15000,
                  }
                )
                table.toggleAllRowsSelected(false)
              })
            }}
          >
            {isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <FileText className="mr-2 size-4" />
            )}
            Create BL (Bon de Livraison)
          </Button>
        </PermissionGate>

        <PermissionGate permission="delivery:manage">
          {lastBL && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <FileText className="size-4" />
                  BL: {lastBL.ref}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem asChild>
                  <a
                    href={lastBL.pdfUrls.standard}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="mr-2 size-4" />
                    Download PDF
                    <ExternalLink className="ml-auto size-3" />
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a
                    href={lastBL.pdfUrls.labelsA4}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="mr-2 size-4" />
                    Labels A4
                    <ExternalLink className="ml-auto size-3" />
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a
                    href={lastBL.pdfUrls.labels10x10}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="mr-2 size-4" />
                    Labels 10x10cm
                    <ExternalLink className="ml-auto size-3" />
                  </a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </PermissionGate>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>{rows.length} parcel(s) selected</span>
        {!canCreateBL && rows.length > 0 && (
          <span className="text-destructive">
            {!allNewParcel && "• Only NEW_PARCEL status allowed "}
            {hasExistingBL && "• Some already have BL "}
            {!sameCompany && "• Mixed companies "}
          </span>
        )}
      </div>
    </DataTableActionBar>
  )
}
