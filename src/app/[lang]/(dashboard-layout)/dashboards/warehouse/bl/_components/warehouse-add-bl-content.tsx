"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createDeliveryNoteBL } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Package,
  Plus,
} from "lucide-react"

import type { WarehouseNewParcelForBL } from "../_lib/queries"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PermissionGate } from "@/components/auth/permission-gate"

interface WarehouseAddBLContentProps {
  newParcelCount: number
  parcels: WarehouseNewParcelForBL[]
  warehouseId: number
}

export function WarehouseAddBLContent({
  newParcelCount,
  parcels,
  warehouseId: _warehouseId,
}: WarehouseAddBLContentProps) {
  const router = useRouter()
  const [showParcelList, setShowParcelList] = React.useState(false)
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const [isPending, startTransition] = React.useTransition()
  const [createdBL, setCreatedBL] = React.useState<{
    ref: string
    pdfUrls: {
      standard: string
      labelsA4: string
      labels10x10: string
    }
    count: number
  } | null>(null)

  // Group parcels by company for validation
  const selectedParcels = parcels.filter((p) => selectedIds.has(p.id))
  const selectedCompanies = new Set(selectedParcels.map((p) => p.company?.id))
  const canCreateBL = selectedIds.size > 0 && selectedCompanies.size <= 1

  const handleSelectAll = () => {
    if (selectedIds.size === parcels.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(parcels.map((p) => p.id)))
    }
  }

  const handleSelect = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const handleCreateBL = () => {
    if (!canCreateBL) return

    startTransition(async () => {
      const result = await createDeliveryNoteBL({
        deliveryOrderIds: Array.from(selectedIds),
      })

      if (!result.success) {
        toast.error(result.error ?? "Failed to create BL")
        return
      }

      const { deliveryNoteRef, pdfUrls, count } = result.data!
      setCreatedBL({ ref: deliveryNoteRef, pdfUrls, count })
      toast.success(
        `BL ${deliveryNoteRef} created successfully with ${count} parcel(s)`
      )

      // Reset selection
      setSelectedIds(new Set())
    })
  }

  const handleDialogClose = () => {
    setCreatedBL(null)
    setShowParcelList(false)
    router.refresh()
  }

  if (!showParcelList) {
    // Initial view: Show count and Add BL button
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              <Package className="h-6 w-6 text-primary" />
              New Parcels Ready for BL
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-6">
            <div className="text-6xl font-bold text-primary">
              {newParcelCount}
            </div>
            <p className="text-muted-foreground">
              {newParcelCount === 0
                ? "No new parcels available for BL creation"
                : newParcelCount === 1
                  ? "parcel ready to be added to a Bon de Livraison"
                  : "parcels ready to be added to a Bon de Livraison"}
            </p>
            <Button
              size="lg"
              className="w-full"
              disabled={newParcelCount === 0}
              onClick={() => setShowParcelList(true)}
            >
              <Plus className="mr-2 h-5 w-5" />
              Add New BL
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Parcel selection view
  return (
    <div className="space-y-4">
      {/* Success Dialog */}
      <Dialog open={!!createdBL} onOpenChange={() => handleDialogClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              BL Created Successfully
            </DialogTitle>
            <DialogDescription>
              Bon de Livraison <strong>{createdBL?.ref}</strong> has been
              created with {createdBL?.count} parcel(s).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm font-medium">Download Options:</p>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.standard, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                Standard PDF
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.labelsA4, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                Labels A4
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.labels10x10, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                Labels 10x10cm
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleDialogClose}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header with actions */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Select Parcels for BL</h2>
          <p className="text-sm text-muted-foreground">
            {selectedIds.size} of {parcels.length} parcel(s) selected
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowParcelList(false)}>
            Back
          </Button>
          <PermissionGate permission="delivery:manage">
            <Button
              onClick={handleCreateBL}
              disabled={isPending || !canCreateBL}
            >
              {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileText className="mr-2 h-4 w-4" />
              )}
              Create BL ({selectedIds.size})
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Validation message */}
      {selectedCompanies.size > 1 && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          Selected parcels belong to different delivery companies. Please select
          parcels from the same company.
        </div>
      )}

      {/* Parcel table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <Checkbox
                  checked={
                    selectedIds.size === parcels.length && parcels.length > 0
                  }
                  onCheckedChange={handleSelectAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>Tracking</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Company</TableHead>
              <TableHead className="text-right">COD Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {parcels.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  No new parcels available
                </TableCell>
              </TableRow>
            ) : (
              parcels.map((parcel) => (
                <TableRow
                  key={parcel.id}
                  className={selectedIds.has(parcel.id) ? "bg-muted/50" : ""}
                >
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(parcel.id)}
                      onCheckedChange={() => handleSelect(parcel.id)}
                      aria-label={`Select ${parcel.trackingNumber}`}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {parcel.trackingNumber}
                  </TableCell>
                  <TableCell>{parcel.order?.orderNumber}</TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{parcel.recipientName}</div>
                      <div className="text-xs text-muted-foreground">
                        {parcel.recipientPhone}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{parcel.recipientCity}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{parcel.company?.name}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatPrice(parcel.codAmount || 0)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
