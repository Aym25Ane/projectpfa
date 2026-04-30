"use client"

import { useState } from "react"
import { toast } from "sonner"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { VariantWithCategory } from "../types"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { deleteVariant, deleteVariants } from "../_lib/actions"

interface DeleteVariantDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant?: VariantWithCategory | null
  variants?: VariantWithCategory[]
  onSuccess?: () => void
  dictionary: DictionaryType["adminDashboard"]["variants"]
}

export function DeleteVariantDialog({
  open,
  onOpenChange,
  variant,
  variants,
  onSuccess,
  dictionary,
}: DeleteVariantDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const { deleteDialog } = dictionary

  const isMultiple = variants && variants.length > 1
  const itemsToDelete = isMultiple ? variants : variant ? [variant] : []
  const count = itemsToDelete.length

  const handleDelete = async () => {
    if (count === 0) return

    setIsLoading(true)

    try {
      let result

      if (isMultiple && variants) {
        const categories = [...new Set(variants.map((v) => v.category))]
        if (categories.length > 1) {
          toast.error(deleteDialog.toasts.differentCategories)
          return
        }

        result = await deleteVariants({
          ids: variants.map((v) => v.id),
          category: categories[0],
        })
      } else if (variant) {
        result = await deleteVariant({
          id: variant.id,
          category: variant.category,
        })
      }

      if (result?.success) {
        toast.success(
          isMultiple
            ? deleteDialog.toasts.pluralSuccess.replace(
                "{count}",
                String(count)
              )
            : deleteDialog.toasts.singleSuccess
        )
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast.error(
          result?.error?.message || deleteDialog.toasts.failed
        )
      }
    } catch (_error) {
      toast.error(deleteDialog.toasts.error)
    } finally {
      setIsLoading(false)
    }
  }

  const getTitle = () => {
    if (isMultiple) {
      return deleteDialog.pluralTitle.replace("{count}", String(count))
    }
    return variant
      ? deleteDialog.singleTitle.replace("{name}", variant.name)
      : deleteDialog.defaultTitle
  }

  const getDescription = () => {
    if (isMultiple) {
      return deleteDialog.pluralDescription.replace("{count}", String(count))
    }
    return variant
      ? deleteDialog.singleDescription.replace("{name}", variant.name)
      : deleteDialog.defaultDescription
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{getTitle()}</AlertDialogTitle>
          <AlertDialogDescription>{getDescription()}</AlertDialogDescription>
          {count > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium mb-2">
                {deleteDialog.variantsToDelete}
              </p>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                {itemsToDelete.slice(0, 5).map((item) => (
                  <li key={item.id}>
                    <span className="font-medium text-foreground">
                      {item.name}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      ({item.category.toLowerCase()})
                    </span>
                  </li>
                ))}
                {count > 5 && (
                  <li className="text-muted-foreground">
                    {deleteDialog.andMore.replace(
                      "{count}",
                      String(count - 5)
                    )}
                  </li>
                )}
              </ul>
            </div>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>
            {deleteDialog.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading || count === 0}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading ? deleteDialog.deleting : deleteDialog.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
