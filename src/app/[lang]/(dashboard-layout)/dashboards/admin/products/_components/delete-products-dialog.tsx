"use client"

import * as React from "react"
import { toast } from "sonner"
import { Archive, Loader2, Trash } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { ProductTableData } from "./products-table-columns"

import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Icons } from "@/components/icons"
import {
  archiveProducts,
  deleteProducts,
  getProductDeletionImpact,
} from "../_lib/actions"

type ProductDeletionImpact = {
  id: number
  name: string
  code: string
  blockingReasons: string[]
  canHardDelete: boolean
}

interface DeleteProductsDialogProps {
  products: ProductTableData[]
  showTrigger?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
  dictionary: DictionaryType["adminDashboard"]["products"]["list"]
}

export function DeleteProductsDialog({
  products,
  showTrigger = true,
  open,
  onOpenChange,
  onSuccess,
  dictionary,
}: DeleteProductsDialogProps) {
  const [isPending, startTransition] = React.useTransition()
  const [isArchivePending, startArchiveTransition] = React.useTransition()
  const [impact, setImpact] = React.useState<ProductDeletionImpact[]>([])
  const [isImpactLoading, setIsImpactLoading] = React.useState(false)

  const productIds = React.useMemo(
    () => products.map((product) => product.id),
    [products]
  )

  const hardDeleteBlocked = impact.some((entry) => !entry.canHardDelete)

  React.useEffect(() => {
    if (!open || productIds.length === 0) {
      setImpact([])
      setIsImpactLoading(false)
      return
    }

    let cancelled = false
    setIsImpactLoading(true)

    void getProductDeletionImpact({ ids: productIds })
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          toast.error(result.error)
          setImpact([])
          return
        }
        setImpact((result.data as ProductDeletionImpact[]) ?? [])
      })
      .catch((error) => {
        if (cancelled) return
        console.error("Failed to load product dependency impact", error)
        toast.error("Failed to load product dependency impact")
      })
      .finally(() => {
        if (!cancelled) {
          setIsImpactLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, productIds])

  function onDelete() {
    startTransition(async () => {
      const { success, error } = await deleteProducts({
        ids: products.map((product) => product.id),
      })

      if (error) {
        toast.error(error)
        return
      }

      if (success) {
        toast.success(success)
        onSuccess?.()
        onOpenChange?.(false)
      }
    })
  }

  function onArchive() {
    startArchiveTransition(async () => {
      const { success, error } = await archiveProducts({
        ids: productIds,
      })

      if (error) {
        toast.error(error)
        return
      }

      if (success) {
        toast.success(success)
        onSuccess?.()
        onOpenChange?.(false)
      }
    })
  }

  const dependencyPreview = (
    <div className="max-h-44 space-y-2 overflow-y-auto rounded-md border p-2 text-xs">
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
              {entry.name} ({entry.code})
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {showTrigger ? (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Trash className="mr-2 size-4" aria-hidden="true" />
            {dictionary.deleteDialog.deleteButtonWithCount.replace(
              "{count}",
              String(products.length)
            )}
          </Button>
        </DialogTrigger>
      ) : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dictionary.deleteDialog.title}</DialogTitle>
          <DialogDescription>
            {dictionary.deleteDialog.description
              .replace("{count}", String(products.length))
              .replace(
                "{count, plural, one {product} other {products}}",
                products.length === 1 ? "product" : "products"
              )}
          </DialogDescription>
          <Alert>
            <AlertDescription>
              Hard delete removes the product, its variant assignments, barcodes, and stock data. Blocked only when purchases or orders exist.
            </AlertDescription>
          </Alert>
          {dependencyPreview}
        </DialogHeader>
        <DialogFooter className="gap-2 sm:space-x-0">
          <DialogClose asChild>
            <Button variant="outline">
              {dictionary.deleteDialog.cancelButton}
            </Button>
          </DialogClose>
          <Button
            aria-label="Archive selected products"
            variant="secondary"
            onClick={onArchive}
            disabled={isPending || isArchivePending}
          >
            {(isArchivePending || isImpactLoading) && (
              <Icons.spinner
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            <Archive className="mr-2 size-4" aria-hidden="true" />
            Archive
          </Button>
          <Button
            aria-label={dictionary.actions.delete}
            variant="destructive"
            onClick={onDelete}
            disabled={isPending || isArchivePending || hardDeleteBlocked}
          >
            {isPending && (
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
