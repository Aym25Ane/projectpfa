"use client"

import { useState } from "react"
import { toast } from "sonner"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { CategoryWithProductCount } from "../types"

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
import { deleteCategories, deleteCategory } from "../_lib/actions"

function getDeleteErrorMessage(
  error: string | undefined,
  dictionary: DictionaryType["adminDashboard"]["categories"]
) {
  if (!error) {
    return dictionary.errors.deleteFailed
  }

  const errorMap: Record<string, string> = {
    "No categories selected": dictionary.errors.noCategorySelected,
    "Category not found": dictionary.errors.notFound,
    "Failed to delete": dictionary.errors.deleteFailed,
    "Failed to delete category": dictionary.errors.deleteFailed,
    "Failed to delete categories": dictionary.errors.deleteFailed,
  }

  return errorMap[error] ?? error
}

interface DeleteCategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: CategoryWithProductCount | null
  categories?: CategoryWithProductCount[]
  onSuccess?: () => void
  dictionary: DictionaryType["adminDashboard"]["categories"]
}

export function DeleteCategoryDialog({
  open,
  onOpenChange,
  category,
  categories,
  onSuccess,
  dictionary,
}: DeleteCategoryDialogProps) {
  const [isLoading, setIsLoading] = useState(false)

  const isMultiple = categories && categories.length > 1
  const isSingle = category && !isMultiple

  async function handleDelete() {
    setIsLoading(true)

    try {
      let result

      if (isMultiple && categories) {
        const ids = categories.map((cat) => cat.id)
        result = await deleteCategories(ids)
      } else if (isSingle && category) {
        result = await deleteCategory({ id: category.id })
      } else {
        toast.error(dictionary.errors.noCategorySelected)
        return
      }

      if (result.success) {
        const message = isMultiple
          ? dictionary.toasts.deletedMultiple.replace(
              "{count}",
              String(categories.length)
            )
          : dictionary.toasts.deleted
        toast.success(message)
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast.error(getDeleteErrorMessage(result.error, dictionary))
      }
    } catch (error) {
      toast.error(dictionary.toasts.somethingWentWrong)
      console.error("Delete category error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const getTitle = () => {
    if (isMultiple) {
      return dictionary.deleteDialog.titleMultiple.replace(
        "{count}",
        String(categories?.length ?? 0)
      )
    }
    return dictionary.deleteDialog.titleSingle
  }

  const getDescription = () => {
    if (isMultiple) {
      return dictionary.deleteDialog.descriptionMultiple.replace(
        "{count}",
        String(categories?.length ?? 0)
      )
    }

    if (category) {
      const hasProducts = category._count.products > 0
      if (hasProducts) {
        return dictionary.deleteDialog.hasProducts
          .replace("{name}", category.name)
          .replace("{count}", String(category._count.products))
      }
      return dictionary.deleteDialog.descriptionSingle.replace(
        "{name}",
        category.name
      )
    }

    return dictionary.deleteDialog.descriptionFallback
  }

  const hasProductsError = category && category._count.products > 0
  const hasAnyProductsError = categories?.some((cat) => cat._count.products > 0)
  const canDelete = !hasProductsError && !hasAnyProductsError

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{getTitle()}</AlertDialogTitle>
          <AlertDialogDescription>
            {getDescription()}
            {hasAnyProductsError && isMultiple && (
              <div className="mt-2 text-destructive">
                {dictionary.deleteDialog.someHaveProducts}
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>
            {dictionary.actions.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading || !canDelete}
            className={!canDelete ? "opacity-50 cursor-not-allowed" : ""}
          >
            {isLoading
              ? dictionary.actions.deleting
              : dictionary.actions.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
