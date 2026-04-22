"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Archive, Loader2 } from "lucide-react"

import type { DeliveryCompanyWithStats } from "../types"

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
import { Button } from "@/components/ui/button"
import {
  archiveDeliveryCompanies,
  deleteDeliveryCompany,
  getDeliveryCompanyDeletionImpact,
} from "../_lib/actions"

type DeliveryCompanyDeletionImpact = {
  id: number
  name: string
  code: string
  isActive: boolean
  isInternal: boolean
  blockingReasons: string[]
  canHardDelete: boolean
}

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
  const [isArchiveLoading, setIsArchiveLoading] = useState(false)
  const [isImpactLoading, setIsImpactLoading] = useState(false)
  const [impact, setImpact] = useState<DeliveryCompanyDeletionImpact[]>([])

  const isMultiple = companies && companies.length > 1
  const isSingle = company && !isMultiple

  const targetCompanies = useMemo(() => {
    if (isMultiple && companies) {
      return companies
    }
    if (company) {
      return [company]
    }
    return []
  }, [company, companies, isMultiple])

  const hardDeleteBlocked = impact.some((entry) => !entry.canHardDelete)

  useEffect(() => {
    if (!open || targetCompanies.length === 0) {
      setImpact([])
      setIsImpactLoading(false)
      return
    }

    let cancelled = false
    setIsImpactLoading(true)

    void getDeliveryCompanyDeletionImpact({
      ids: targetCompanies.map((entry) => entry.id),
    })
      .then((result) => {
        if (cancelled) return

        if (!result.success) {
          toast.error(result.error || "Failed to load dependency impact")
          setImpact([])
          return
        }

        setImpact((result.data as DeliveryCompanyDeletionImpact[]) ?? [])
      })
      .catch((error) => {
        if (cancelled) return
        console.error("Failed to load delivery company deletion impact", error)
        toast.error("Failed to load dependency impact")
      })
      .finally(() => {
        if (!cancelled) {
          setIsImpactLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, targetCompanies])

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

  async function handleArchive() {
    setIsArchiveLoading(true)

    try {
      const ids = targetCompanies.map((entry) => entry.id)
      const result = await archiveDeliveryCompanies(ids)

      if (!result.success) {
        toast.error(result.error || "Failed to archive delivery companies")
        return
      }

      toast.success(
        `${result.data?.count ?? ids.length} compan${(result.data?.count ?? ids.length) === 1 ? "y" : "ies"} archived`
      )
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      toast.error("Something went wrong")
      console.error("Archive delivery company error:", error)
    } finally {
      setIsArchiveLoading(false)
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
      const hasWarehouses = companies?.some((c) => c._count.warehouses > 0)
      if (hasWarehouses) {
        return `Some companies are assigned to warehouses. They cannot be deleted until unassigned.`
      }
      return `Are you sure you want to delete ${companies?.length} delivery companies? This will also delete all their cities. This action cannot be undone.`
    }

    if (company) {
      if (company._count.warehouses > 0) {
        return `Cannot delete "${company.name}" because it is assigned to ${company._count.warehouses} warehouse(s). Please unassign it first.`
      }
      const citiesCount = company._count.cities
      return `Are you sure you want to delete "${company.name}"? This will also delete all ${citiesCount} cities associated with it. This action cannot be undone.`
    }

    return "Are you sure you want to delete this delivery company? This action cannot be undone."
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
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{getTitle()}</AlertDialogTitle>
          <AlertDialogDescription>{getDescription()}</AlertDialogDescription>
          {dependencyPreview}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <Button
            type="button"
            variant="secondary"
            onClick={handleArchive}
            disabled={isLoading || isArchiveLoading}
          >
            {(isArchiveLoading || isImpactLoading) && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            <Archive className="mr-2 h-4 w-4" />
            Archive Instead
          </Button>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading || isArchiveLoading || hardDeleteBlocked}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading ? "Deleting..." : "Hard Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
