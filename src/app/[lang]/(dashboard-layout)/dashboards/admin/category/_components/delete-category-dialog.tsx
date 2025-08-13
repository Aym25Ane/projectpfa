"use client"

import { useState } from "react"
import { toast } from "sonner"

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

import { deleteCategory, deleteCategories } from "../_lib/actions"
import type { CategoryWithProductCount } from "../types"

interface DeleteCategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: CategoryWithProductCount | null
  categories?: CategoryWithProductCount[]
  onSuccess?: () => void
}

export function DeleteCategoryDialog({
  open,
  onOpenChange,
  category,
  categories,
  onSuccess,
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
        toast.error("No category selected")
        return
      }

      if (result.success) {
        const message = isMultiple 
          ? `${categories.length} categories deleted successfully`
          : "Category deleted successfully"
        toast.success(message)
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast.error(result.error || "Failed to delete")
      }
    } catch (error) {
      toast.error("Something went wrong")
      console.error("Delete category error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const getTitle = () => {
    if (isMultiple) {
      return `Delete ${categories?.length} categories?`
    }
    return "Delete category?"
  }

  const getDescription = () => {
    if (isMultiple) {
      return `Are you sure you want to delete ${categories?.length} categories? This action cannot be undone.`
    }
    
    if (category) {
      const hasProducts = category._count.products > 0
      if (hasProducts) {
        return `Cannot delete "${category.name}" because it has ${category._count.products} products associated with it. Please remove or reassign the products first.`
      }
      return `Are you sure you want to delete "${category.name}"? This action cannot be undone.`
    }

    return "Are you sure you want to delete this category? This action cannot be undone."
  }

  const hasProductsError = category && category._count.products > 0
  const hasAnyProductsError = categories?.some(cat => cat._count.products > 0)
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
                Some categories have products associated with them and cannot be deleted.
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading || !canDelete}
            className={!canDelete ? "opacity-50 cursor-not-allowed" : ""}
          >
            {isLoading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
