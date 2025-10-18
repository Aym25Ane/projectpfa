"use client"

import * as React from "react"
import { useCallback, useMemo, useState, useTransition } from "react"
import {
  createRole,
  deleteRole,
  setRolePermissions,
  updateRole,
} from "@/actions/rbac/roles"
import { toast } from "sonner"

import type { PermissionModuleGroup } from "./roles-manager/permissions-card"
import type { InitialData, Permission, Role } from "./roles-manager/types"

import { getDashboardMeta } from "./roles-manager/constants"
import { DashboardAccessCard } from "./roles-manager/dashboard-access-card"
import { PermissionsCard } from "./roles-manager/permissions-card"
import { RoleOverviewCard } from "./roles-manager/role-overview-card"
import { RolesSidebar } from "./roles-manager/roles-sidebar"
import { StepIndicator } from "./roles-manager/step-indicator"
import { usePermissionState } from "./roles-manager/use-permission-state"
import { formatPermissionLabel } from "./roles-manager/utils"

export function RolesManager({ initialData }: { initialData: InitialData }) {
  const [isPending, startTransition] = useTransition()
  const [filter, setFilter] = useState("")
  const [permissionQuery, setPermissionQuery] = useState("")
  const [roles, setRoles] = useState<Role[]>(initialData.roles)
  const [selectedRole, setSelectedRole] = useState<Role | null>(
    initialData.roles[0] ?? null
  )

  const dashboardMeta = useMemo(
    () => getDashboardMeta(initialData.permissions),
    [initialData.permissions]
  )

  const dashboardPermissionIds = useMemo(
    () => new Set(dashboardMeta.map((item) => item.permission.id)),
    [dashboardMeta]
  )

  const permissionModules = useMemo<PermissionModuleGroup[]>(() => {
    const moduleMap = new Map<string, Permission[]>()

    for (const permission of initialData.permissions) {
      if (permission.module === "dashboard") continue
      const bucket = moduleMap.get(permission.module) ?? []
      bucket.push(permission)
      moduleMap.set(permission.module, bucket)
    }

    return Array.from(moduleMap.entries())
      .map(([module, perms]) => ({
        module,
        permissions: perms.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.module.localeCompare(b.module))
  }, [initialData.permissions])

  const {
    activeStep,
    setActiveStep,
    permissionSelection,
    selectedDashboardCount,
    togglePermission,
    resetPermissionSelection,
    hasPermissionChanges,
  } = usePermissionState(selectedRole, dashboardPermissionIds)

  const filteredRoles = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return roles

    return roles.filter((role) =>
      [role.name, role.description].some((field) =>
        field?.toLowerCase().includes(query)
      )
    )
  }, [filter, roles])

  const filteredPermissionModules = useMemo(() => {
    const query = permissionQuery.trim().toLowerCase()
    if (!query) return permissionModules

    return permissionModules
      .map((group) => {
        const matchesModule = group.module.toLowerCase().includes(query)
        if (matchesModule) return group

        const permissions = group.permissions.filter((permission) => {
          const label = formatPermissionLabel(permission.name)
          return (
            permission.name.toLowerCase().includes(query) ||
            label.toLowerCase().includes(query)
          )
        })

        return permissions.length ? { module: group.module, permissions } : null
      })
      .filter((group): group is PermissionModuleGroup => Boolean(group))
  }, [permissionModules, permissionQuery])

  const setRoleWithData = useCallback((role: Role) => {
    setRoles((prev) => prev.map((item) => (item.id === role.id ? role : item)))
    setSelectedRole(role)
  }, [])

  const refresh = useCallback(
    (role?: Role) => {
      startTransition(() => {
        window.history.replaceState(null, "", location.href)
        if (role) setSelectedRole(role)
      })
    },
    [setSelectedRole, startTransition]
  )

  const onCreate = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const form = event.currentTarget
      const fd = new FormData(form)

      startTransition(() => {
        void (async () => {
          const res = await createRole(fd)
          if (!res?.ok || !res.role) {
            toast.error(res?.error ?? "Failed to create role")
            return
          }

          const role = res.role as Role
          toast.success("Role created")
          setRoles((prev) => [...prev, role])
          setSelectedRole(role)
          form.reset()
          refresh(role)
        })()
      })
    },
    [refresh, startTransition]
  )

  const onUpdate = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (!selectedRole) return

      const fd = new FormData(event.currentTarget)
      fd.set("id", selectedRole.id)

      startTransition(() => {
        void (async () => {
          const res = await updateRole(fd)
          if (!res?.ok || !res.role) {
            toast.error(res?.error ?? "Failed to update role")
            return
          }

          const role = res.role as Role
          toast.success("Role updated")
          setRoleWithData(role)
          refresh(role)
        })()
      })
    },
    [refresh, selectedRole, setRoleWithData, startTransition]
  )

  const onDelete = useCallback(() => {
    if (!selectedRole) return

    startTransition(() => {
      void (async () => {
        const res = await deleteRole(selectedRole.id)
        if (!res?.ok) {
          toast.error(res?.error ?? "Failed to delete role")
          return
        }

        toast.success("Role deleted")
        setRoles((prev) => {
          const next = prev.filter((role) => role.id !== selectedRole.id)
          const nextSelected = next[0] ?? null
          setSelectedRole(nextSelected)
          return next
        })
        refresh()
      })()
    })
  }, [refresh, selectedRole, startTransition])

  const handleSavePermissions = useCallback(() => {
    if (!selectedRole || !hasPermissionChanges) return

    const permissionsToPersist = Array.from(permissionSelection)

    startTransition(() => {
      void (async () => {
        const res = await setRolePermissions(
          selectedRole.id,
          permissionsToPersist
        )
        if (!res?.ok || !res.role) {
          toast.error(res?.error ?? "Failed to update permissions")
          return
        }

        const role = res.role as Role
        toast.success("Permissions updated")
        setRoleWithData(role)
        refresh(role)
      })()
    })
  }, [
    hasPermissionChanges,
    permissionSelection,
    refresh,
    selectedRole,
    setRoleWithData,
    startTransition,
  ])

  const handleResetPermissions = useCallback(() => {
    resetPermissionSelection()
  }, [resetPermissionSelection])

  const handleResetFilters = useCallback(() => {
    resetPermissionSelection()
    setPermissionQuery("")
  }, [resetPermissionSelection])

  return (
    <div className="grid gap-6 xl:grid-cols-[320px,1fr]">
      <RolesSidebar
        roles={roles}
        filteredRoles={filteredRoles}
        selectedRoleId={selectedRole?.id}
        filter={filter}
        onFilterChange={setFilter}
        onSelectRole={setSelectedRole}
        onCreateRole={onCreate}
        isPending={isPending}
      />

      <div className="space-y-6">
        <RoleOverviewCard
          selectedRole={selectedRole}
          isPending={isPending}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onResetFilters={handleResetFilters}
        />

        <section className="space-y-4">
          <StepIndicator
            activeStep={selectedRole ? activeStep : "dashboards"}
            selectedDashboardCount={selectedDashboardCount}
            permissionCount={permissionSelection.size}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <DashboardAccessCard
              dashboards={dashboardMeta}
              permissionSelection={permissionSelection}
              onToggle={togglePermission}
              isPending={isPending}
              onShowPermissions={() => setActiveStep("permissions")}
              disabled={!selectedRole}
              canManagePermissions={selectedDashboardCount > 0}
            />

            <PermissionsCard
              modules={filteredPermissionModules}
              permissionSelection={permissionSelection}
              onToggle={togglePermission}
              query={permissionQuery}
              onQueryChange={setPermissionQuery}
              isPending={isPending}
              hasChanges={hasPermissionChanges}
              onSave={handleSavePermissions}
              onReset={handleResetPermissions}
              disabled={!selectedRole || selectedDashboardCount === 0}
            />
          </div>
        </section>
      </div>
    </div>
  )
}
