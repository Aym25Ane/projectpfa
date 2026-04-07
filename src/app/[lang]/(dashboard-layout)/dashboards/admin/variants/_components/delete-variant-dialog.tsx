"use client"

import { useState } from "react"
import { toast } from "sonner"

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
}

export function DeleteVariantDialog({
  open,
  onOpenChange,
  variant,
  variants,
  onSuccess,
}: DeleteVariantDialogProps) {
  const [isLoading, setIsLoading] = useState(false)

  const isMultiple = variants && variants.length > 1
  const itemsToDelete = isMultiple ? variants : variant ? [variant] : []
  const count = itemsToDelete.length

  const handleDelete = async () => {
    if (count === 0) return

    setIsLoading(true)

    try {
      let result

      if (isMultiple && variants) {
        // Check if all variants are of the same category
        const categories = [...new Set(variants.map((v) => v.category))]
        if (categories.length > 1) {
          toast.error("Cannot delete variants of different categories at once")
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
            ? `Successfully deleted ${count} variants`
            : "Variant deleted successfully"
        )
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast.error(result?.error?.message || "Failed to delete variant(s)")
      }
    } catch (_error) {
      toast.error("Something went wrong")
    } finally {
      setIsLoading(false)
    }
  }

  const getTitle = () => {
    if (isMultiple) {
      return `Delete ${count} variants?`
    }
    return variant ? `Delete "${variant.name}"?` : "Delete variant?"
  }

  const getDescription = () => {
    if (isMultiple) {
      return `Are you sure you want to delete these ${count} variants? This action cannot be undone.`
    }
    return variant
      ? `Are you sure you want to delete "${variant.name}"? This action cannot be undone.`
      : "Are you sure you want to delete this variant? This action cannot be undone."
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{getTitle()}</AlertDialogTitle>
          <AlertDialogDescription>{getDescription()}</AlertDialogDescription>
          {count > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium mb-2">Variants to delete:</p>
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
                    ...and {count - 5} more
                  </li>
                )}
              </ul>
            </div>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading || count === 0}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
