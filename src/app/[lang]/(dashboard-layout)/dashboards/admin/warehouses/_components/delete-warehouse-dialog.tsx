"use client"

import * as React from "react"
import { toast } from "sonner"
import { ArchiveIcon, Loader2, TrashIcon } from "lucide-react"

import type { Row } from "@tanstack/react-table"
import type { WarehouseWithManagers } from "../types"

import { useMediaQuery } from "@/hooks/use-media-query"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { Icons } from "@/components/icons"
import {
  archiveWarehouses,
  deleteWarehouses,
  getWarehouseDeletionImpact,
} from "../_lib/actions"

type WarehouseDeletionImpact = {
  id: number
  name: string
  isSystem: boolean
  isActive: boolean
  blockingReasons: string[]
  canHardDelete: boolean
}

interface DeleteWarehousesDialogProps extends React.ComponentPropsWithoutRef<
  typeof Dialog
> {
  warehouses: Row<WarehouseWithManagers>["original"][]
  showTrigger?: boolean
  onSuccess?: () => void
}

export function DeleteWarehousesDialog({
  warehouses,
  showTrigger = true,
  onSuccess,
  ...props
}: DeleteWarehousesDialogProps) {
  const [isDeletePending, startDeleteTransition] = React.useTransition()
  const [isArchivePending, startArchiveTransition] = React.useTransition()
  const isDesktop = useMediaQuery("(min-width: 640px)")
  const [impact, setImpact] = React.useState<WarehouseDeletionImpact[]>([])
  const [isImpactLoading, setIsImpactLoading] = React.useState(false)

  const warehouseIds = React.useMemo(
    () => warehouses.map((warehouse) => warehouse.id),
    [warehouses]
  )

  const hardDeleteBlocked = impact.some((entry) => !entry.canHardDelete)

  React.useEffect(() => {
    if (!props.open || warehouseIds.length === 0) {
      setImpact([])
      setIsImpactLoading(false)
      return
    }

    let cancelled = false
    setIsImpactLoading(true)

    void getWarehouseDeletionImpact({ ids: warehouseIds })
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          toast.error(result.error)
          setImpact([])
          return
        }
        setImpact((result.data as WarehouseDeletionImpact[]) ?? [])
      })
      .catch((error) => {
        if (cancelled) return
        console.error("Failed to load warehouse deletion impact", error)
        toast.error("Failed to load warehouse dependency impact")
      })
      .finally(() => {
        if (!cancelled) {
          setIsImpactLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [props.open, warehouseIds])

  function onDelete() {
    startDeleteTransition(async () => {
      const { error } = await deleteWarehouses({
        ids: warehouses.map((warehouse) => warehouse.id),
      })

      if (error) {
        toast.error(error)
        return
      }

      props.onOpenChange?.(false)
      toast.success("Warehouses deleted")
      onSuccess?.()
    })
  }

  function onArchive() {
    startArchiveTransition(async () => {
      const { data, error } = await archiveWarehouses({
        ids: warehouseIds,
      })

      if (error) {
        toast.error(error)
        return
      }

      props.onOpenChange?.(false)
      toast.success(
        `${data?.archivedCount ?? warehouseIds.length} warehouses archived`
      )
      onSuccess?.()
    })
  }

  const dependencyPreview = (
    <div className="mt-2 max-h-40 space-y-2 overflow-y-auto rounded-md border p-2 text-xs">
      {isImpactLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Checking dependencies...
        </div>
      ) : impact.length === 0 ? (
        <p className="text-muted-foreground">
          No dependency information available.
        </p>
      ) : (
        impact.map((entry) => (
          <div key={entry.id} className="space-y-1">
            <p className="font-medium">
              {entry.name} (#{entry.id})
            </p>
            {entry.canHardDelete ? (
              <p className="text-emerald-700">
                No blocking dependencies found.
              </p>
            ) : (
              <p className="text-amber-700">
                {entry.blockingReasons.join(", ")}
              </p>
            )}
          </div>
        ))
      )}
    </div>
  )

  if (isDesktop) {
    return (
      <Dialog {...props}>
        {showTrigger ? (
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <TrashIcon className="mr-2 size-4" aria-hidden="true" />
              Delete ({warehouses.length})
            </Button>
          </DialogTrigger>
        ) : null}
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you absolutely sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete your{" "}
              <span className="font-medium">{warehouses.length}</span>
              {warehouses.length === 1 ? " warehouse" : " warehouses"} from our
              servers.
            </DialogDescription>
            {dependencyPreview}
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              aria-label="Archive selected rows"
              variant="secondary"
              onClick={onArchive}
              disabled={isArchivePending || isDeletePending}
            >
              {(isArchivePending || isImpactLoading) && (
                <Icons.spinner
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              <ArchiveIcon className="mr-2 size-4" aria-hidden="true" />
              Archive Instead
            </Button>
            <Button
              aria-label="Delete selected rows"
              variant="destructive"
              onClick={onDelete}
              disabled={
                isDeletePending || isArchivePending || hardDeleteBlocked
              }
            >
              {isDeletePending && (
                <Icons.spinner
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              Hard Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer {...props}>
      {showTrigger ? (
        <DrawerTrigger asChild>
          <Button variant="outline" size="sm">
            <TrashIcon className="mr-2 size-4" aria-hidden="true" />
            Delete ({warehouses.length})
          </Button>
        </DrawerTrigger>
      ) : null}
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Are you absolutely sure?</DrawerTitle>
          <DrawerDescription>
            This action cannot be undone. This will permanently delete your{" "}
            <span className="font-medium">{warehouses.length}</span>
            {warehouses.length === 1 ? " warehouse" : " warehouses"} from our
            servers.
          </DrawerDescription>
          {dependencyPreview}
        </DrawerHeader>
        <DrawerFooter className="gap-2 sm:space-x-0">
          <DrawerClose asChild>
            <Button variant="outline">Cancel</Button>
          </DrawerClose>
          <Button
            aria-label="Archive selected rows"
            variant="secondary"
            onClick={onArchive}
            disabled={isArchivePending || isDeletePending}
          >
            {(isArchivePending || isImpactLoading) && (
              <Icons.spinner
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            <ArchiveIcon className="mr-2 size-4" aria-hidden="true" />
            Archive Instead
          </Button>
          <Button
            aria-label="Delete selected rows"
            variant="destructive"
            onClick={onDelete}
            disabled={isDeletePending || isArchivePending || hardDeleteBlocked}
          >
            {isDeletePending && (
              <Icons.spinner
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Hard Delete
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
