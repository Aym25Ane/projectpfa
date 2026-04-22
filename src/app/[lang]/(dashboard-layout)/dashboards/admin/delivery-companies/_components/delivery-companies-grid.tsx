"use client"

import { useCallback, useState } from "react"
import { Building2, Filter, Plus, Search, X } from "lucide-react"

import type { DeliveryCompanyWithStats } from "../types"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DeleteDeliveryCompanyDialog } from "./delete-delivery-company-dialog"
import { DeliveryCompanyCard } from "./delivery-company-card"
import { DeliveryCompanyFormDialog } from "./delivery-company-form-dialog"

interface DeliveryCompaniesGridProps {
  initialData: DeliveryCompanyWithStats[]
}

export function DeliveryCompaniesGrid({
  initialData,
}: DeliveryCompaniesGridProps) {
  // Dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedCompany, setSelectedCompany] =
    useState<DeliveryCompanyWithStats | null>(null)

  // Filter state (client-side for snappy feel)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all")
  const [typeFilter, setTypeFilter] = useState<"all" | "internal" | "external">(
    "all"
  )

  const handleEdit = useCallback((company: DeliveryCompanyWithStats) => {
    setSelectedCompany(company)
    setEditDialogOpen(true)
  }, [])

  const handleDelete = useCallback((company: DeliveryCompanyWithStats) => {
    setSelectedCompany(company)
    setDeleteDialogOpen(true)
  }, [])

  // Apply client-side filters
  const filtered = initialData.filter((c) => {
    if (
      search &&
      !c.name.toLowerCase().includes(search.toLowerCase()) &&
      !c.code.toLowerCase().includes(search.toLowerCase())
    ) {
      return false
    }
    if (statusFilter === "active" && !c.isActive) return false
    if (statusFilter === "inactive" && c.isActive) return false
    if (typeFilter === "internal" && !c.isInternal) return false
    if (typeFilter === "external" && c.isInternal) return false
    return true
  })

  const internalCount = initialData.filter((c) => c.isInternal).length
  const externalCount = initialData.filter((c) => !c.isInternal).length
  const hasFilters =
    search !== "" || statusFilter !== "all" || typeFilter !== "all"

  return (
    <div className="space-y-8">
      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-4 transition-all hover:border-primary/20 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-muted-foreground">
                Total Integrations
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {initialData.length}
              </p>
            </div>
            <div className="rounded-lg bg-primary/10 p-3">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4 transition-all hover:border-blue-500/20 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-muted-foreground">
                External
              </p>
              <p className="text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {externalCount}
              </p>
            </div>
            <div className="h-2 w-2 rounded-full bg-blue-500" />
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4 transition-all hover:border-emerald-500/20 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-muted-foreground">
                Internal
              </p>
              <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {internalCount}
              </p>
            </div>
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-10 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
            >
              <SelectTrigger className="h-10 w-[140px] text-sm">
                <Filter className="mr-2 h-4 w-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={typeFilter}
              onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}
            >
              <SelectTrigger className="h-10 w-[130px] text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="internal">Internal</SelectItem>
                <SelectItem value="external">External</SelectItem>
              </SelectContent>
            </Select>

            {hasFilters && (
              <Button
                variant="outline"
                size="sm"
                className="h-10 text-sm"
                onClick={() => {
                  setSearch("")
                  setStatusFilter("all")
                  setTypeFilter("all")
                }}
              >
                <X className="mr-1.5 h-4 w-4" />
                Clear
              </Button>
            )}

            <PermissionGate permission="delivery-companies:manage">
              <Button
                size="sm"
                className="h-10 gap-2 whitespace-nowrap"
                onClick={() => setCreateDialogOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Add Integration
              </Button>
            </PermissionGate>
          </div>
        </div>

        {hasFilters && (
          <p className="text-sm text-muted-foreground">
            Showing{" "}
            <span className="font-semibold text-foreground">
              {filtered.length}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-foreground">
              {initialData.length}
            </span>{" "}
            integration
            {initialData.length !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-24 text-center">
          <div className="rounded-lg bg-muted/50 p-3 mb-4">
            <Building2 className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-base font-medium text-foreground">
            {hasFilters
              ? "No integrations match your filters"
              : "No delivery integrations yet"}
          </p>
          {!hasFilters && (
            <p className="mt-2 text-sm text-muted-foreground">
              Create your first integration to get started
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((company) => (
            <DeliveryCompanyCard
              key={company.id}
              company={company}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <DeliveryCompanyFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      <DeliveryCompanyFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        company={selectedCompany}
      />

      <DeleteDeliveryCompanyDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        companies={selectedCompany ? [selectedCompany] : []}
        onSuccess={() => setSelectedCompany(null)}
      />
    </div>
  )
}
