"use client"

import * as React from "react"
import { useCallback, useMemo, useState } from "react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import { Check, ChevronDown, Loader2, Search } from "lucide-react"

import { cn } from "@/lib/utils"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"

interface Permission {
  id: string
  name: string
  module: string
}

interface PermissionModule {
  module: string
  permissions: Permission[]
}

interface TeamRole {
  id: string
  name: string
  description: string | null
  permissionIds: string[]
  isActive: boolean
}

interface RoleEditorProps {
  role?: TeamRole
  permissionModules: PermissionModule[]
  onSave: (data: {
    name: string
    description?: string
    permissionIds: string[]
  }) => Promise<void>
  onCancel: () => void
  isPending: boolean
}

function formatModuleLabel(module: string): string {
  return module
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function formatPermissionLabel(name: string): string {
  // Convert "products:create" to "Create Products"
  const [module, action] = name.split(":")
  const actionLabel = action
    ? action.charAt(0).toUpperCase() + action.slice(1)
    : ""
  const moduleLabel = module
    ? module.charAt(0).toUpperCase() + module.slice(1)
    : ""
  return `${actionLabel} ${moduleLabel}`.trim()
}

export function RoleEditor({
  role,
  permissionModules,
  onSave,
  onCancel,
  isPending,
}: RoleEditorProps) {
  const [name, setName] = useState(role?.name ?? "")
  const [description, setDescription] = useState(role?.description ?? "")
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(
    new Set(role?.permissionIds ?? [])
  )
  const [permissionQuery, setPermissionQuery] = useState("")

  const isEditing = !!role

  // Filter permission modules based on search
  const filteredModules = useMemo(() => {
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
      .filter(Boolean) as PermissionModule[]
  }, [permissionModules, permissionQuery])

  const togglePermission = useCallback((permissionId: string) => {
    setSelectedPermissions((prev) => {
      const next = new Set(prev)
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return next
    })
  }, [])

  const toggleModuleAll = useCallback(
    (module: PermissionModule, enabled: boolean) => {
      setSelectedPermissions((prev) => {
        const next = new Set(prev)
        for (const permission of module.permissions) {
          if (enabled) {
            next.add(permission.id)
          } else {
            next.delete(permission.id)
          }
        }
        return next
      })
    },
    []
  )

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!name.trim()) return

      await onSave({
        name: name.trim(),
        description: description.trim() || undefined,
        permissionIds: Array.from(selectedPermissions),
      })
    },
    [name, description, selectedPermissions, onSave]
  )

  const hasChanges = useMemo(() => {
    if (!role) return name.trim().length > 0

    const originalPermissions = new Set(role.permissionIds)
    const permissionsChanged =
      originalPermissions.size !== selectedPermissions.size ||
      !Array.from(selectedPermissions).every((id) =>
        originalPermissions.has(id)
      )

    return (
      name !== role.name ||
      description !== (role.description ?? "") ||
      permissionsChanged
    )
  }, [role, name, description, selectedPermissions])

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEditing ? "Edit Role" : "Create New Role"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Role Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Order Manager"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe what this role can do..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isPending}
                rows={2}
              />
            </div>
          </div>

          {/* Permissions */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">Permissions</h3>
                <p className="text-sm text-muted-foreground">
                  Select the permissions for this role
                </p>
              </div>
              <Badge variant="outline">
                {selectedPermissions.size} selected
              </Badge>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search permissions..."
                value={permissionQuery}
                onChange={(e) => setPermissionQuery(e.target.value)}
                className="pl-9"
                disabled={isPending}
              />
            </div>

            <div className="rounded-lg border">
              <ScrollArea className="h-[350px]">
                {filteredModules.length === 0 ? (
                  <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                    No permissions match your search.
                  </div>
                ) : (
                  <Accordion
                    type="multiple"
                    defaultValue={filteredModules.map((m) => m.module)}
                    className="w-full"
                  >
                    {filteredModules.map(({ module, permissions }) => {
                      const selectedCount = permissions.filter((p) =>
                        selectedPermissions.has(p.id)
                      ).length
                      const allSelected = selectedCount === permissions.length
                      const someSelected =
                        selectedCount > 0 && selectedCount < permissions.length

                      return (
                        <AccordionItem key={module} value={module}>
                          <AccordionPrimitive.Header className="flex">
                            <div className="flex flex-1 items-center gap-3 px-4 py-4">
                              <Checkbox
                                checked={
                                  allSelected
                                    ? true
                                    : someSelected
                                      ? "indeterminate"
                                      : false
                                }
                                onCheckedChange={(checked) => {
                                  if (checked !== "indeterminate") {
                                    toggleModuleAll(
                                      { module, permissions },
                                      checked as boolean
                                    )
                                  }
                                }}
                                disabled={isPending}
                              />
                              <AccordionPrimitive.Trigger className="flex flex-1 items-center justify-between text-sm font-medium transition-all hover:underline cursor-pointer [&[data-state=open]>svg]:rotate-180">
                                <span className="font-medium">
                                  {formatModuleLabel(module)}
                                </span>
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary">
                                    {selectedCount} / {permissions.length}
                                  </Badge>
                                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200" />
                                </div>
                              </AccordionPrimitive.Trigger>
                            </div>
                          </AccordionPrimitive.Header>
                          <AccordionContent className="px-4 pb-4">
                            <div className="grid gap-2 sm:grid-cols-2">
                              {permissions.map((permission) => {
                                const isSelected = selectedPermissions.has(
                                  permission.id
                                )
                                return (
                                  <div
                                    key={permission.id}
                                    className={cn(
                                      "flex items-start gap-3 rounded-md border p-3 transition-colors cursor-pointer",
                                      isSelected
                                        ? "border-primary bg-primary/5"
                                        : "hover:bg-muted/50"
                                    )}
                                    onClick={() =>
                                      !isPending &&
                                      togglePermission(permission.id)
                                    }
                                  >
                                    <Checkbox
                                      checked={isSelected}
                                      onCheckedChange={() =>
                                        togglePermission(permission.id)
                                      }
                                      onClick={(e) => e.stopPropagation()}
                                      disabled={isPending}
                                      className="mt-0.5"
                                    />
                                    <div className="space-y-1">
                                      <p className="text-sm font-medium leading-none">
                                        {formatPermissionLabel(permission.name)}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        {permission.name}
                                      </p>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      )
                    })}
                  </Accordion>
                )}
              </ScrollArea>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || !name.trim() || !hasChanges}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isEditing ? "Saving..." : "Creating..."}
                </>
              ) : isEditing ? (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Save Changes
                </>
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Create Role
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
