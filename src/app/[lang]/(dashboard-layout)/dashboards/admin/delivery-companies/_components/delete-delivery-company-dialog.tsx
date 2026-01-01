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

import { deleteDeliveryCompany } from "../_lib/actions"
import type { DeliveryCompanyWithStats } from "../types"

interface DeleteDeliveryCompanyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company?: DeliveryCompanyWithStats | null
  companies?: DeliveryCompanyWithStats[]
  onSuccess?: () => void
}

export function DeleteDeliveryCompanyDialog({
  open,
  onOpenChange,
  company,
  companies,
  onSuccess,
}: DeleteDeliveryCompanyDialogProps) {
  const [isLoading, setIsLoading] = useState(false)

  const isMultiple = companies && companies.length > 1
  const isSingle = company && !isMultiple

  async function handleDelete() {
    setIsLoading(true)

    try {
      let successCount = 0
      const errorMessages: string[] = []

      if (isMultiple && companies) {
        for (const comp of companies) {
          const result = await deleteDeliveryCompany({ id: comp.id })
          if (result.success) {
            successCount++
          } else {
            errorMessages.push(`${comp.name}: ${result.error}`)
          }
        }

        if (successCount === companies.length) {
          toast.success(`${successCount} companies deleted successfully`)
          onOpenChange(false)
          onSuccess?.()
        } else if (successCount > 0) {
          toast.warning(
            `${successCount} of ${companies.length} companies deleted. Some failed.`
          )
          onOpenChange(false)
          onSuccess?.()
        } else {
          toast.error("Failed to delete companies")
          errorMessages.forEach((msg) => toast.error(msg))
        }
      } else if (isSingle && company) {
        const result = await deleteDeliveryCompany({ id: company.id })

        if (result.success) {
          toast.success("Delivery company deleted successfully")
          onOpenChange(false)
          onSuccess?.()
        } else {
          toast.error(result.error || "Failed to delete")
        }
      } else {
        toast.error("No company selected")
        return
      }
    } catch (error) {
      toast.error("Something went wrong")
      console.error("Delete delivery company error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const getTitle = () => {
    if (isMultiple) {
      return `Delete ${companies?.length} delivery companies?`
    }
    return "Delete delivery company?"
  }

  const getDescription = () => {
    if (isMultiple) {
      const hasWarehouses = companies?.some(
        (c) => c._count.warehouses > 0
      )
      if (hasWarehouses) {
        return `Some companies are assigned to warehouses. They cannot be deleted until unassigned.`
      }
      return `Are you sure you want to delete ${companies?.length} delivery companies? This will also delete all their cities. This action cannot be undone.`
    }

    if (company) {
      if (company._count.warehouses > 0) {
        return `Cannot delete "${company.name}" because it is assigned to ${company._count.warehouses} warehouse(s). Please unassign it first.`
      }
      return `Are you sure you want to delete "${company.name}"? This will also delete all ${company._count.deliveryFees} cities associated with it. This action cannot be undone.`
    }

    return "Are you sure you want to delete this delivery company? This action cannot be undone."
  }

  const hasWarehousesError = company && company._count.warehouses > 0
  const hasAnyWarehousesError = companies?.some(
    (c) => c._count.warehouses > 0
  )
  const canDelete = !hasWarehousesError && !hasAnyWarehousesError

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{getTitle()}</AlertDialogTitle>
          <AlertDialogDescription>{getDescription()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading || !canDelete}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
