"use client"

import * as React from "react"
import { toast } from "sonner"
import { Trash } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { ProductTableData } from "./products-table-columns"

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
import { deleteProducts } from "../_lib/actions"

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
        </DialogHeader>
        <DialogFooter className="gap-2 sm:space-x-0">
          <DialogClose asChild>
            <Button variant="outline">
              {dictionary.deleteDialog.cancelButton}
            </Button>
          </DialogClose>
          <Button
            aria-label={dictionary.actions.delete}
            variant="destructive"
            onClick={onDelete}
            disabled={isPending}
          >
            {isPending && (
              <Icons.spinner
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            {dictionary.deleteDialog.deleteButton.replace(
              "{count}",
              String(products.length)
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
