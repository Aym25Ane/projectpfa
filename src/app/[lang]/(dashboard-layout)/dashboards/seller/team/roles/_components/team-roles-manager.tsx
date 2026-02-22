"use client"

import * as React from "react"
import { useCallback, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import {
  createTeamRole,
  deleteTeamRole,
  toggleTeamRoleStatus,
  updateTeamRole,
} from "@/actions/seller-team/roles"
import { toast } from "sonner"
import { ArrowLeft, Plus, Search, Shield } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PermissionGate } from "@/components/auth/permission-gate"
import { RoleCard } from "./role-card"
import { RoleEditor } from "./role-editor"

interface Permission {
  id: string
  name: string
  module: string
}

interface TeamRole {
  id: string
  name: string
  description: string | null
  permissionIds: string[]
  isActive: boolean
  createdAt: Date
  _count: {
    members: number
  }
}

interface TeamRolesManagerProps {
  initialRoles: TeamRole[]
  delegatablePermissions: Permission[]
  dictionary: DictionaryType
  locale: string
}

export function TeamRolesManager({
  initialRoles,
  delegatablePermissions,
  dictionary: _dictionary,
  locale,
}: TeamRolesManagerProps) {
  const router = useRouter()
  const params = useParams()
  const lang = params.lang ?? locale

  const [isPending, startTransition] = useTransition()
  const [roles, setRoles] = useState<TeamRole[]>(initialRoles)
  const [selectedRole, setSelectedRole] = useState<TeamRole | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [filter, setFilter] = useState("")

  // Group permissions by module
  const permissionModules = useMemo(() => {
    const moduleMap = new Map<string, Permission[]>()

    for (const permission of delegatablePermissions) {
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
  }, [delegatablePermissions])

  // Filter roles
  const filteredRoles = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return roles

    return roles.filter((role) =>
      [role.name, role.description].some((field) =>
        field?.toLowerCase().includes(query)
      )
    )
  }, [filter, roles])

  // Active and inactive roles
  const activeRoles = useMemo(
    () => filteredRoles.filter((r) => r.isActive),
    [filteredRoles]
  )
  const inactiveRoles = useMemo(
    () => filteredRoles.filter((r) => !r.isActive),
    [filteredRoles]
  )

  const handleCreateRole = useCallback(
    async (data: {
      name: string
      description?: string
      permissionIds: string[]
    }) => {
      startTransition(async () => {
        const result = await createTeamRole(data)
        if (result.success) {
          toast.success("Role created successfully")
          setRoles((prev) => [...prev, result.data as TeamRole])
          setIsCreating(false)
          setSelectedRole(result.data as TeamRole)
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to create role")
        }
      })
    },
    [router]
  )

  const handleUpdateRole = useCallback(
    async (
      roleId: string,
      data: { name?: string; description?: string; permissionIds?: string[] }
    ) => {
      startTransition(async () => {
        const result = await updateTeamRole(roleId, data)
        if (result.success) {
          toast.success("Role updated successfully")
          setRoles((prev) =>
            prev.map((r) => (r.id === roleId ? { ...r, ...result.data } : r))
          )
          setSelectedRole((prev) =>
            prev?.id === roleId ? { ...prev, ...result.data } : prev
          )
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to update role")
        }
      })
    },
    [router]
  )

  const handleToggleStatus = useCallback(
    async (roleId: string) => {
      startTransition(async () => {
        const result = await toggleTeamRoleStatus(roleId)
        if (result.success && result.data) {
          toast.success(
            `Role ${result.data.isActive ? "activated" : "deactivated"}`
          )
          setRoles((prev) =>
            prev.map((r) =>
              r.id === roleId ? { ...r, isActive: result.data!.isActive } : r
            )
          )
          setSelectedRole((prev) =>
            prev?.id === roleId
              ? { ...prev, isActive: result.data!.isActive }
              : prev
          )
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to toggle role status")
        }
      })
    },
    [router]
  )

  const handleDeleteRole = useCallback(
    async (roleId: string) => {
      startTransition(async () => {
        const result = await deleteTeamRole(roleId)
        if (result.success) {
          toast.success("Role deleted successfully")
          setRoles((prev) => prev.filter((r) => r.id !== roleId))
          if (selectedRole?.id === roleId) {
            setSelectedRole(null)
          }
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to delete role")
        }
      })
    },
    [router, selectedRole]
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/${lang}/dashboards/seller/team`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Team Roles</h1>
            <p className="text-muted-foreground">
              Create and manage roles for your team members
            </p>
          </div>
        </div>
        <PermissionGate permission="team:manage">
          <Button onClick={() => setIsCreating(true)} disabled={isCreating}>
            <Plus className="mr-2 h-4 w-4" />
            Create Role
          </Button>
        </PermissionGate>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Roles List */}
        <div className="lg:col-span-1 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search roles..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="pl-9"
            />
          </div>

          <Tabs defaultValue="active" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="active">
                Active ({activeRoles.length})
              </TabsTrigger>
              <TabsTrigger value="inactive">
                Inactive ({inactiveRoles.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="active" className="space-y-2 mt-4">
              {activeRoles.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                    <Shield className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      No active roles
                    </p>
                  </CardContent>
                </Card>
              ) : (
                activeRoles.map((role) => (
                  <RoleCard
                    key={role.id}
                    role={role}
                    isSelected={selectedRole?.id === role.id}
                    onClick={() => {
                      setSelectedRole(role)
                      setIsCreating(false)
                    }}
                    onToggleStatus={() => handleToggleStatus(role.id)}
                    onDelete={() => handleDeleteRole(role.id)}
                    isPending={isPending}
                  />
                ))
              )}
            </TabsContent>

            <TabsContent value="inactive" className="space-y-2 mt-4">
              {inactiveRoles.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                    <Shield className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      No inactive roles
                    </p>
                  </CardContent>
                </Card>
              ) : (
                inactiveRoles.map((role) => (
                  <RoleCard
                    key={role.id}
                    role={role}
                    isSelected={selectedRole?.id === role.id}
                    onClick={() => {
                      setSelectedRole(role)
                      setIsCreating(false)
                    }}
                    onToggleStatus={() => handleToggleStatus(role.id)}
                    onDelete={() => handleDeleteRole(role.id)}
                    isPending={isPending}
                  />
                ))
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Role Editor */}
        <div className="lg:col-span-2">
          {isCreating ? (
            <RoleEditor
              permissionModules={permissionModules}
              onSave={handleCreateRole}
              onCancel={() => setIsCreating(false)}
              isPending={isPending}
            />
          ) : selectedRole ? (
            <RoleEditor
              role={selectedRole}
              permissionModules={permissionModules}
              onSave={(data) => handleUpdateRole(selectedRole.id, data)}
              onCancel={() => setSelectedRole(null)}
              isPending={isPending}
            />
          ) : (
            <Card className="h-full border-dashed">
              <CardContent className="flex h-full min-h-[400px] flex-col items-center justify-center text-center">
                <Shield className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No Role Selected</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-2">
                  Select a role from the list to edit its permissions, or create
                  a new role.
                </p>
                <PermissionGate permission="team:manage">
                  <Button className="mt-4" onClick={() => setIsCreating(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Create New Role
                  </Button>
                </PermissionGate>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
