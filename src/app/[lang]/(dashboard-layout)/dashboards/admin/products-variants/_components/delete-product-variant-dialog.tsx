"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AlertTriangle, Loader2 } from "lucide-react"

import type { ProductVariantWithDetails } from "../types"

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
import { deleteProductVariant } from "../_lib/actions"

interface DeleteProductVariantDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant?: ProductVariantWithDetails | null
  variants?: ProductVariantWithDetails[]
  onSuccess?: () => void
}

export function DeleteProductVariantDialog({
  open,
  onOpenChange,
  variant,
  variants,
  onSuccess,
}: DeleteProductVariantDialogProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleDelete = async () => {
    setIsLoading(true)
    try {
      if (variant && !variants) {
        // Delete single variant
        const result = await deleteProductVariant({ id: variant.id })
        if (result.error) {
          toast.error(result.error)
        } else {
          toast.success("Product variant deleted successfully")
          onSuccess?.()
          onOpenChange(false)
        }
      } else if (variants && variants.length > 0) {
        // Bulk delete variants
        const results = await Promise.allSettled(
          variants.map((v) => deleteProductVariant({ id: v.id }))
        )

        const successful = results.filter(
          (r) => r.status === "fulfilled"
        ).length
        const failed = results.filter((r) => r.status === "rejected").length

        if (failed > 0) {
          toast.error(
            `Failed to delete ${failed} variants. ${successful} deleted successfully.`
          )
        } else {
          toast.success(`Successfully deleted ${successful} product variants`)
        }

        onSuccess?.()
        onOpenChange(false)
      }
    } catch (_error) {
      toast.error("Failed to delete product variant(s)")
      console.error("Error deleting product variant(s):")
    } finally {
      setIsLoading(false)
    }
  }

  const displayText = variant
    ? {
        title: "Delete Product Variant",
        description: `Are you sure you want to delete the variant "${variant.name}" (SKU: ${variant.sku})? This action cannot be undone and will remove all associated data.`,
      }
    : variants && variants.length > 0
      ? {
          title: "Delete Product Variants",
          description: `Are you sure you want to delete ${variants.length} product variants? This action cannot be undone and will remove all associated data.`,
        }
      : {
          title: "Delete Product Variant",
          description: "No variant selected for deletion.",
        }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            {displayText.title}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {displayText.description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {/* Warning for variant dependencies */}
        {(variant || (variants && variants.length > 0)) && (
          <div className="rounded-md bg-yellow-50 p-4">
            <div className="flex">
              <AlertTriangle className="h-5 w-5 text-yellow-400" />
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">Warning</h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>
                    Deleting {variant ? "this variant" : "these variants"} will
                    also remove:
                  </p>
                  <ul className="mt-1 list-disc list-inside">
                    <li>All product assignments using this variant</li>
                    <li>Stock information in main and warehouse stocks</li>
                    <li>Barcode associations</li>
                    <li>Purchase and order history</li>
                    <li>Stock movement records</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete{" "}
            {variant
              ? "Variant"
              : variants
                ? `${variants.length} Variants`
                : ""}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
