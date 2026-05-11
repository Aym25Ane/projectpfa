"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createInternalDeliveryNoteBL } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_lib/internal-bl-actions"
import { createDeliveryNoteBL } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { formatDeliveryCopy } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import { toast } from "sonner"
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Home,
  Loader2,
  Package,
  Plus,
  Truck,
} from "lucide-react"

import type {
  WarehouseNewInternalParcelForBL,
  WarehouseNewParcelForBL,
} from "../_lib/queries"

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PermissionGate } from "@/components/auth/permission-gate"

interface WarehouseUnifiedAddBLContentProps {
  warehouseId: number
  // External delivery data
  externalNewParcelCount: number
  externalParcels: WarehouseNewParcelForBL[]
  // Internal delivery data
  internalNewParcelCount: number
  internalParcels: WarehouseNewInternalParcelForBL[]
  dictionary: Record<string, any>
}

export function WarehouseUnifiedAddBLContent({
  warehouseId: _warehouseId,
  externalNewParcelCount,
  externalParcels,
  internalNewParcelCount,
  internalParcels,
  dictionary,
}: WarehouseUnifiedAddBLContentProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = React.useState<"external" | "internal">(
    "external"
  )
  const [showParcelList, setShowParcelList] = React.useState(false)
  const [selectedExternalIds, setSelectedExternalIds] = React.useState<
    Set<string>
  >(new Set())
  const [selectedInternalIds, setSelectedInternalIds] = React.useState<
    Set<string>
  >(new Set())
  const [isPending, startTransition] = React.useTransition()
  const [createdBL, setCreatedBL] = React.useState<{
    ref: string
    pdfUrls: {
      standard: string
      labelsA4: string
      labels10x10: string
    }
    count: number
    isInternal: boolean
  } | null>(null)

  // External parcels - Group by company for validation
  const selectedExternalParcels = externalParcels.filter((p) =>
    selectedExternalIds.has(p.id)
  )
  const selectedCompanies = new Set(
    selectedExternalParcels.map((p) => p.company?.id)
  )
  const canCreateExternalBL =
    selectedExternalIds.size > 0 && selectedCompanies.size <= 1

  // Internal parcels - All from same warehouse, no company validation needed
  const canCreateInternalBL = selectedInternalIds.size > 0

  const handleSelectAllExternal = () => {
    if (selectedExternalIds.size === externalParcels.length) {
      setSelectedExternalIds(new Set())
    } else {
      setSelectedExternalIds(new Set(externalParcels.map((p) => p.id)))
    }
  }

  const handleSelectExternal = (id: string) => {
    const newSelected = new Set(selectedExternalIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedExternalIds(newSelected)
  }

  const handleSelectAllInternal = () => {
    if (selectedInternalIds.size === internalParcels.length) {
      setSelectedInternalIds(new Set())
    } else {
      setSelectedInternalIds(new Set(internalParcels.map((p) => p.id)))
    }
  }

  const handleSelectInternal = (id: string) => {
    const newSelected = new Set(selectedInternalIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedInternalIds(newSelected)
  }

  const handleCreateExternalBL = () => {
    if (!canCreateExternalBL) return

    startTransition(async () => {
      const result = await createDeliveryNoteBL({
        deliveryOrderIds: Array.from(selectedExternalIds),
      })

      if (!result.success) {
        toast.error(result.error ?? dictionary.createFailed ?? "Failed to create BL")
        return
      }

      const { deliveryNoteRef, pdfUrls, count } = result.data!
      setCreatedBL({ ref: deliveryNoteRef, pdfUrls, count, isInternal: false })
      toast.success(
        formatDeliveryCopy(
          dictionary.createSuccess ??
            "BL {ref} created successfully with {count} parcel(s)",
          { ref: deliveryNoteRef, count }
        )
      )
      setSelectedExternalIds(new Set())
    })
  }

  const handleCreateInternalBL = () => {
    if (!canCreateInternalBL) return

    startTransition(async () => {
      const result = await createInternalDeliveryNoteBL({
        internalDeliveryIds: Array.from(selectedInternalIds),
      })

      if (!result.success) {
        toast.error(
          result.error ??
            dictionary.createInternalFailed ??
            "Failed to create internal BL"
        )
        return
      }

      const { deliveryNoteRef, pdfUrls, count } = result.data!
      setCreatedBL({ ref: deliveryNoteRef, pdfUrls, count, isInternal: true })
      toast.success(
        formatDeliveryCopy(
          dictionary.createInternalSuccess ??
            "Internal BL {ref} created successfully with {count} parcel(s)",
          { ref: deliveryNoteRef, count }
        )
      )
      setSelectedInternalIds(new Set())
    })
  }

  const handleDialogClose = () => {
    setCreatedBL(null)
    setShowParcelList(false)
    router.refresh()
  }

  const totalNewParcels = externalNewParcelCount + internalNewParcelCount

  if (!showParcelList) {
    // Initial view: Show count and Add BL button
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              <Package className="h-6 w-6 text-primary" />
              {dictionary.title ?? "New Parcels Ready for BL"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-6">
            <div className="text-6xl font-bold text-primary">
              {totalNewParcels}
            </div>
            <div className="flex justify-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Truck className="h-4 w-4" />
                <span>
                  {externalNewParcelCount} {dictionary.external ?? "External"}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Home className="h-4 w-4" />
                <span>
                  {internalNewParcelCount} {dictionary.internal ?? "Internal"}
                </span>
              </div>
            </div>
            <p className="text-muted-foreground">
              {totalNewParcels === 0
                ? dictionary.noneReady ??
                  "No new parcels available for BL creation"
                : totalNewParcels === 1
                  ? dictionary.readySingle ??
                    "parcel ready to be added to a Bon de Livraison"
                  : dictionary.readyPlural ??
                    "parcels ready to be added to a Bon de Livraison"}
            </p>
            <Button
              size="lg"
              className="w-full"
              disabled={totalNewParcels === 0}
              onClick={() => setShowParcelList(true)}
            >
              <Plus className="mr-2 h-5 w-5" />
              {dictionary.addButton ?? "Add New BL"}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Parcel selection view with tabs
  return (
    <div className="space-y-4">
      {/* Success Dialog */}
      <Dialog open={!!createdBL} onOpenChange={() => handleDialogClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              {formatDeliveryCopy(
                dictionary.successTitle ?? "{type}BL Created Successfully",
                {
                  type: createdBL?.isInternal
                    ? (dictionary.successTypeInternal ?? "Internal ")
                    : "",
                }
              )}
            </DialogTitle>
            <DialogDescription>
              {createdBL &&
                formatDeliveryCopy(
                  dictionary.successDescription ??
                    "Bon de Livraison {ref} has been created with {count} parcel(s).",
                  {
                    ref: createdBL.ref,
                    count: createdBL.count,
                  }
                )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm font-medium">
              {dictionary.downloadOptions ?? "Download Options:"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.standard, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                {dictionary.standardPdf ?? "Standard PDF"}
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
                {dictionary.labelsA4 ?? "Labels A4"}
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
                {dictionary.labels10x10 ?? "Labels 10x10cm"}
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleDialogClose}>
              {dictionary.done ?? "Done"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header with back button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            {dictionary.selectionTitle ?? "Select Parcels for BL"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {dictionary.selectionDescription ??
              "Choose between external or internal delivery parcels"}
          </p>
        </div>
        <Button variant="outline" onClick={() => setShowParcelList(false)}>
          {dictionary.back ?? "Back"}
        </Button>
      </div>

      {/* Tabs for External / Internal */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "external" | "internal")}
        className="w-full"
      >
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="external" className="flex items-center gap-2">
            <Truck className="h-4 w-4" />
            {dictionary.external ?? "External"} ({externalNewParcelCount})
          </TabsTrigger>
          <TabsTrigger value="internal" className="flex items-center gap-2">
            <Home className="h-4 w-4" />
            {dictionary.internal ?? "Internal"} ({internalNewParcelCount})
          </TabsTrigger>
        </TabsList>

        {/* External Parcels Tab */}
        <TabsContent value="external" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {formatDeliveryCopy(
                dictionary.selectedSummary ??
                  "{selected} of {total} parcel(s) selected",
                {
                  selected: selectedExternalIds.size,
                  total: externalParcels.length,
                }
              )}
            </p>
            <PermissionGate permission="delivery:manage">
              <Button
                onClick={handleCreateExternalBL}
                disabled={isPending || !canCreateExternalBL}
              >
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                {formatDeliveryCopy(
                  dictionary.createExternal ??
                    "Create External BL ({count})",
                  { count: selectedExternalIds.size }
                )}
              </Button>
            </PermissionGate>
          </div>

          {/* Validation message */}
          {selectedCompanies.size > 1 && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {dictionary.mixedCompanies ??
                "Selected parcels belong to different delivery companies. Please select parcels from the same company."}
            </div>
          )}

          {/* External parcel table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        selectedExternalIds.size === externalParcels.length &&
                        externalParcels.length > 0
                      }
                      onCheckedChange={handleSelectAllExternal}
                      aria-label={dictionary.selectAll ?? "Select all"}
                    />
                  </TableHead>
                  <TableHead>{dictionary.table?.tracking ?? "Tracking"}</TableHead>
                  <TableHead>{dictionary.table?.order ?? "Order"}</TableHead>
                  <TableHead>
                    {dictionary.table?.recipient ?? "Recipient"}
                  </TableHead>
                  <TableHead>{dictionary.table?.city ?? "City"}</TableHead>
                  <TableHead>{dictionary.table?.company ?? "Company"}</TableHead>
                  <TableHead className="text-right">
                    {dictionary.table?.cod ?? "COD Amount"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {externalParcels.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      {dictionary.table?.emptyExternal ??
                        "No external parcels available for BL"}
                    </TableCell>
                  </TableRow>
                ) : (
                  externalParcels.map((parcel) => (
                    <TableRow
                      key={parcel.id}
                      className={
                        selectedExternalIds.has(parcel.id) ? "bg-muted/50" : ""
                      }
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedExternalIds.has(parcel.id)}
                          onCheckedChange={() =>
                            handleSelectExternal(parcel.id)
                          }
                          aria-label={formatDeliveryCopy(
                            dictionary.selectParcel ?? "Select {value}",
                            { value: parcel.trackingNumber ?? parcel.id }
                          )}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {parcel.trackingNumber}
                      </TableCell>
                      <TableCell>{parcel.order?.orderNumber}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {parcel.recipientName}
                          </div>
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
        </TabsContent>

        {/* Internal Parcels Tab */}
        <TabsContent value="internal" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {formatDeliveryCopy(
                dictionary.selectedSummary ??
                  "{selected} of {total} parcel(s) selected",
                {
                  selected: selectedInternalIds.size,
                  total: internalParcels.length,
                }
              )}
            </p>
            <PermissionGate permission="bl:manage">
              <Button
                onClick={handleCreateInternalBL}
                disabled={isPending || !canCreateInternalBL}
              >
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                {formatDeliveryCopy(
                  dictionary.createInternal ??
                    "Create Internal BL ({count})",
                  { count: selectedInternalIds.size }
                )}
              </Button>
            </PermissionGate>
          </div>

          {/* Internal parcel table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        selectedInternalIds.size === internalParcels.length &&
                        internalParcels.length > 0
                      }
                      onCheckedChange={handleSelectAllInternal}
                      aria-label={dictionary.selectAll ?? "Select all"}
                    />
                  </TableHead>
                  <TableHead>
                    {dictionary.table?.deliveryNumber ?? "Delivery #"}
                  </TableHead>
                  <TableHead>{dictionary.table?.order ?? "Order"}</TableHead>
                  <TableHead>
                    {dictionary.table?.recipient ?? "Recipient"}
                  </TableHead>
                  <TableHead>{dictionary.table?.city ?? "City"}</TableHead>
                  <TableHead>{dictionary.table?.driver ?? "Driver"}</TableHead>
                  <TableHead className="text-right">
                    {dictionary.table?.cod ?? "COD Amount"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {internalParcels.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      {dictionary.table?.emptyInternal ??
                        "No internal parcels available for BL"}
                    </TableCell>
                  </TableRow>
                ) : (
                  internalParcels.map((parcel) => (
                    <TableRow
                      key={parcel.id}
                      className={
                        selectedInternalIds.has(parcel.id) ? "bg-muted/50" : ""
                      }
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedInternalIds.has(parcel.id)}
                          onCheckedChange={() =>
                            handleSelectInternal(parcel.id)
                          }
                          aria-label={formatDeliveryCopy(
                            dictionary.selectParcel ?? "Select {value}",
                            { value: parcel.deliveryNumber }
                          )}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {parcel.deliveryNumber}
                      </TableCell>
                      <TableCell>{parcel.order?.orderNumber}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {parcel.order?.customer?.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {parcel.order?.customer?.phone}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{parcel.recipientCity}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          <Home className="mr-1 h-3 w-3" />
                          {dictionary.driverInternal ?? "Internal"}
                        </Badge>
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
        </TabsContent>
      </Tabs>
    </div>
  )
}
