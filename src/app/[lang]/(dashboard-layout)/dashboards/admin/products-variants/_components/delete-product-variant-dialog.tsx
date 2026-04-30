"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AlertTriangle, Loader2 } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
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
  dictionary: DictionaryType["adminDashboard"]["productVariants"]
}

export function DeleteProductVariantDialog({
  open,
  onOpenChange,
  variant,
  variants,
  onSuccess,
  dictionary,
}: DeleteProductVariantDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const dict = dictionary.deleteDialog

  const handleDelete = async () => {
    setIsLoading(true)
    try {
      if (variant && !variants) {
        // Delete single variant
        const result = await deleteProductVariant({ id: variant.id })
        if (result.error) {
          toast.error(result.error)
        } else {
          toast.success(dict.toasts.singleSuccess)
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
            dict.toasts.partialFailure
              .replace("{failed}", String(failed))
              .replace("{successful}", String(successful))
          )
        } else {
          toast.success(
            dict.toasts.pluralSuccess.replace("{count}", String(successful))
          )
        }

        onSuccess?.()
        onOpenChange(false)
      }
    } catch (_error) {
      toast.error(dict.toasts.failed)
      console.error("Error deleting product variant(s):")
    } finally {
      setIsLoading(false)
    }
  }

  const displayText = variant
    ? {
        title: dict.singleTitle,
        description: dict.singleDescription
          .replace("{name}", variant.name)
          .replace("{sku}", variant.sku),
      }
    : variants && variants.length > 0
      ? {
          title: dict.pluralTitle.replace("{count}", String(variants.length)),
          description: dict.pluralDescription.replace(
            "{count}",
            String(variants.length)
          ),
        }
      : {
          title: dict.defaultTitle,
          description: dict.defaultDescription,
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
                <h3 className="text-sm font-medium text-yellow-800">
                  {dict.warning.title}
                </h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>
                    {variant
                      ? dict.warning.singleDescription
                      : dict.warning.pluralDescription}
                  </p>
                  <ul className="mt-1 list-disc list-inside">
                    {dict.warning.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>
            {dict.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {variant
              ? dict.deleteSingle
              : variants
                ? dict.deletePlural.replace("{count}", String(variants.length))
                : dict.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
