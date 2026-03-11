"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { CheckCircle2, Loader2, Wrench } from "lucide-react"

import type { StockDiscrepancy } from "../_lib/queries"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { fixAllDiscrepancies, fixStockDiscrepancy } from "../_lib/actions"

interface DiscrepanciesTableProps {
  discrepancies: StockDiscrepancy[]
  warehouseId: number
  dictionary: {
    table: {
      product: string
      variant: string
      current: string
      expected: string
      discrepancy: string
      breakdown: string
      actions: string
    }
    breakdown: {
      transferred: string
      sold: string
      pos: string
      returns: string
    }
    actions: {
      fix: string
      fixAll: string
      fixing: string
    }
    toast: {
      fixSuccess: string
      fixError: string
      fixAllSuccess: string
      fixAllError: string
    }
    confirmDialog: {
      title: string
      description: string
      fixAllTitle: string
      fixAllDescription: string
      cancel: string
      confirm: string
    }
  }
}

export function DiscrepanciesTable({
  discrepancies,
  warehouseId,
  dictionary,
}: DiscrepanciesTableProps) {
  const [isPending, startTransition] = useTransition()
  const [fixingId, setFixingId] = useState<number | null>(null)
  const [fixedIds, setFixedIds] = useState<Set<number>>(new Set())

  const handleFix = async (discrepancy: StockDiscrepancy) => {
    setFixingId(discrepancy.warehouseStockId)
    startTransition(async () => {
      const result = await fixStockDiscrepancy(
        discrepancy.warehouseStockId,
        discrepancy.productVariantAssignmentId,
        warehouseId,
        discrepancy.quantityDiscrepancy
      )

      if (result.success) {
        toast.success(dictionary.toast.fixSuccess, {
          description: result.message,
        })
        setFixedIds((prev) => new Set(prev).add(discrepancy.warehouseStockId))
      } else {
        toast.error(dictionary.toast.fixError, {
          description: result.message,
        })
      }
      setFixingId(null)
    })
  }

  const handleFixAll = async () => {
    startTransition(async () => {
      const unfixedDiscrepancies = discrepancies.filter(
        (d) => !fixedIds.has(d.warehouseStockId)
      )

      const result = await fixAllDiscrepancies(
        warehouseId,
        unfixedDiscrepancies.map((d) => ({
          warehouseStockId: d.warehouseStockId,
          productVariantAssignmentId: d.productVariantAssignmentId,
          quantityDiscrepancy: d.quantityDiscrepancy,
        }))
      )

      if (result.success) {
        toast.success(dictionary.toast.fixAllSuccess, {
          description: result.message,
        })
        setFixedIds(new Set(discrepancies.map((d) => d.warehouseStockId)))
      } else {
        toast.error(dictionary.toast.fixAllError, {
          description: result.message,
        })
      }
    })
  }

  const unfixedCount = discrepancies.filter(
    (d) => !fixedIds.has(d.warehouseStockId)
  ).length

  if (discrepancies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
        <h3 className="text-lg font-semibold">No Discrepancies Found</h3>
        <p className="text-muted-foreground mt-1">
          All stock records are consistent with the expected values.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Fix All Button */}
      {unfixedCount > 0 && (
        <div className="flex justify-end">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="default" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Wrench className="mr-2 h-4 w-4" />
                )}
                {dictionary.actions.fixAll} ({unfixedCount})
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {dictionary.confirmDialog.fixAllTitle}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {dictionary.confirmDialog.fixAllDescription.replace(
                    "{count}",
                    String(unfixedCount)
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {dictionary.confirmDialog.cancel}
                </AlertDialogCancel>
                <AlertDialogAction onClick={handleFixAll}>
                  {dictionary.confirmDialog.confirm}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}

      {/* Discrepancies Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{dictionary.table.product}</TableHead>
              <TableHead>{dictionary.table.variant}</TableHead>
              <TableHead className="text-center">
                {dictionary.table.current}
              </TableHead>
              <TableHead className="text-center">
                {dictionary.table.expected}
              </TableHead>
              <TableHead className="text-center">
                {dictionary.table.discrepancy}
              </TableHead>
              <TableHead>{dictionary.table.breakdown}</TableHead>
              <TableHead className="text-right">
                {dictionary.table.actions}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {discrepancies.map((discrepancy) => {
              const isFixed = fixedIds.has(discrepancy.warehouseStockId)
              const isFixing = fixingId === discrepancy.warehouseStockId

              return (
                <TableRow
                  key={discrepancy.warehouseStockId}
                  className={isFixed ? "opacity-50" : ""}
                >
                  <TableCell>
                    <div>
                      <div className="font-medium">
                        {discrepancy.productName}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {discrepancy.productCode}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <div>{discrepancy.variantName}</div>
                      {discrepancy.variantSku && (
                        <div className="text-xs text-muted-foreground">
                          {discrepancy.variantSku}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div>
                      <div className="font-mono">
                        {discrepancy.currentQuantity}
                      </div>
                      {discrepancy.currentReserved > 0 && (
                        <div className="text-xs text-muted-foreground">
                          ({discrepancy.currentReserved} reserved)
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="font-mono">
                      {discrepancy.expectedQuantity}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={
                        discrepancy.quantityDiscrepancy < 0
                          ? "destructive"
                          : "default"
                      }
                      className="font-mono"
                    >
                      {discrepancy.quantityDiscrepancy > 0 ? "+" : ""}
                      {discrepancy.quantityDiscrepancy}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="text-xs space-y-0.5 cursor-help">
                            <div>
                              {dictionary.breakdown.transferred}:{" "}
                              <span className="font-mono">
                                {discrepancy.totalTransferred}
                              </span>
                            </div>
                            <div>
                              {dictionary.breakdown.sold}:{" "}
                              <span className="font-mono">
                                -{discrepancy.totalSoldViaOrders}
                              </span>
                            </div>
                            <div>
                              {dictionary.breakdown.pos}:{" "}
                              <span className="font-mono">
                                -{discrepancy.totalPOSSales}
                              </span>
                            </div>
                            <div>
                              {dictionary.breakdown.returns}:{" "}
                              <span className="font-mono">
                                +{discrepancy.totalReturned}
                              </span>
                            </div>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-sm">
                          <p className="text-sm">
                            Expected = Transferred - Sold - POS + Returns
                          </p>
                          <p className="text-sm font-mono mt-1">
                            {discrepancy.expectedQuantity} ={" "}
                            {discrepancy.totalTransferred} -{" "}
                            {discrepancy.totalSoldViaOrders} -{" "}
                            {discrepancy.totalPOSSales} +{" "}
                            {discrepancy.totalReturned}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </TableCell>
                  <TableCell className="text-right">
                    {isFixed ? (
                      <Badge variant="secondary">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Fixed
                      </Badge>
                    ) : (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                          >
                            {isFixing ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Wrench className="h-4 w-4" />
                            )}
                            <span className="ml-2 sr-only sm:not-sr-only">
                              {dictionary.actions.fix}
                            </span>
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              {dictionary.confirmDialog.title}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              {dictionary.confirmDialog.description
                                .replace("{product}", discrepancy.productName)
                                .replace("{variant}", discrepancy.variantName)
                                .replace(
                                  "{amount}",
                                  String(
                                    Math.abs(discrepancy.quantityDiscrepancy)
                                  )
                                )}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>
                              {dictionary.confirmDialog.cancel}
                            </AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleFix(discrepancy)}
                            >
                              {dictionary.confirmDialog.confirm}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
