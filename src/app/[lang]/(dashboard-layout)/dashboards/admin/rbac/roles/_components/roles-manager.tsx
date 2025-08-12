"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import {
  createRole,
  deleteRole,
  setRolePermissions,
  updateRole,
} from "@/actions/rbac/roles"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type Permission = { id: string; name: string; module: string }

type Role = {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  users: { userId: string; roleId: string }[]
  permissions: { permission: Permission }[]
}

type InitialData = { roles: Role[]; permissions: Permission[] }

export function RolesManager({ initialData }: { initialData: InitialData }) {
  const [isPending, startTransition] = useTransition()
  const [filter, setFilter] = useState("")
  const [selectedRole, setSelectedRole] = useState<Role | null>(
    initialData.roles[0] ?? null
  )
  const [roles, setRoles] = useState<Role[]>(initialData.roles)

  const filteredRoles = roles.filter((r) =>
    r.name.toLowerCase().includes(filter.toLowerCase())
  )
  // Guard against null selectedRole and optional-chain permissions safely
  const selectedPermissionIds = new Set(
    selectedRole?.permissions?.map((rp) => rp.permission.id) ?? []
  )

  function refresh(newRole?: Role) {
    startTransition(() => {
      // Soft refresh marker: replace state to allow server re-render on next load
      window.history.replaceState(null, "", location.href)
      if (newRole) setSelectedRole(newRole)
    })
  }

  function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // Capture the form before entering async/transition boundaries
    const form = e.currentTarget
    const fd = new FormData(form)
    startTransition(() => {
      void (async () => {
        const res = await createRole(fd)
        if (!res?.ok || !res.role) {
          toast.error(res?.error ?? "Failed to create role")
          return
        }
        toast.success("Role created")
        setRoles((prev) => [...prev, res.role as Role])
        setSelectedRole(res.role as Role)
        // Use captured form to avoid null currentTarget after async boundary
        form.reset()
        refresh(res.role as Role)
      })()
    })
  }

  function onUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!selectedRole) return
    const fd = new FormData(e.currentTarget)
    fd.set("id", selectedRole.id)
    startTransition(() => {
      void (async () => {
        const res = await updateRole(fd)
        if (!res?.ok || !res.role) {
          toast.error(res?.error ?? "Failed to update role")
          return
        }
        toast.success("Role updated")
        const role = res.role as Role
        setRoles((prev) => prev.map((r) => (r.id === role.id ? role : r)))
        setSelectedRole((prev) => (prev && prev.id === role.id ? role : prev))
        refresh(role)
      })()
    })
  }

  function onDelete() {
    if (!selectedRole) return
    startTransition(() => {
      void (async () => {
        const res = await deleteRole(selectedRole.id)
        if (!res?.ok) {
          toast.error(res?.error ?? "Failed to delete role")
          return
        }
        toast.success("Role deleted")
        setRoles((prev) => prev.filter((r) => r.id !== selectedRole.id))
        setSelectedRole((prev) =>
          prev && prev.id === selectedRole.id ? null : prev
        )
        refresh()
      })()
    })
  }

  function togglePermission(pid: string, checked: boolean | string) {
    if (!selectedRole) return
    const current = new Set(
      selectedRole.permissions.map((rp) => rp.permission.id)
    )
    if (checked) current.add(pid)
    else current.delete(pid)
    startTransition(() => {
      void (async () => {
        const res = await setRolePermissions(
          selectedRole.id,
          Array.from(current)
        )
        if (!res?.ok || !res.role) {
          toast.error(res?.error ?? "Failed to update permissions")
          return
        }
        toast.success("Permissions updated")
        const role = res.role as Role
        setSelectedRole(role)
        setRoles((prev) => prev.map((r) => (r.id === role.id ? role : r)))
        refresh(role)
      })()
    })
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Card className="md:col-span-1">
        <CardHeader>
          <CardTitle>Roles</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="Filter roles…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <div className="max-h-[420px] overflow-auto space-y-1">
            {filteredRoles.map((r) => (
              <button
                key={r.id}
                className={`w-full text-left px-3 py-2 rounded-md hover:bg-muted ${selectedRole?.id === r.id ? "bg-muted" : ""}`}
                onClick={() => setSelectedRole(r)}
              >
                <div className="font-medium">{r.name}</div>
                {r.description ? (
                  <div className="text-xs text-muted-foreground">
                    {r.description}
                  </div>
                ) : null}
              </button>
            ))}
          </div>
          <Separator />
          <form onSubmit={onCreate} className="space-y-3">
            <Label className="text-sm">Create new role</Label>
            <Input
              name="name"
              placeholder="Role name"
              required
              disabled={isPending}
            />
            <Input
              name="description"
              placeholder="Optional description"
              disabled={isPending}
            />
            <Button type="submit" disabled={isPending}>
              Create
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Role details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {!selectedRole ? (
            <div className="text-sm text-muted-foreground">
              Select a role to view details
            </div>
          ) : (
            <>
              <form
                onSubmit={onUpdate}
                className="grid grid-cols-1 md:grid-cols-3 gap-3"
              >
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    name="name"
                    defaultValue={selectedRole.name}
                    disabled={isPending || selectedRole.isSystem}
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Description</Label>
                  <Input
                    name="description"
                    defaultValue={selectedRole.description ?? ""}
                    disabled={isPending}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={isPending}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={onDelete}
                    disabled={isPending || selectedRole.isSystem}
                  >
                    Delete
                  </Button>
                </div>
              </form>

              <Separator />

              <div className="space-y-3">
                <div className="font-medium">Permissions</div>
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10"></TableHead>
                        <TableHead>Permission</TableHead>
                        <TableHead className="hidden md:table-cell">
                          Module
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {initialData.permissions.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="w-10">
                            <Checkbox
                              checked={selectedPermissionIds.has(p.id)}
                              onCheckedChange={(c) => togglePermission(p.id, c)}
                              disabled={isPending}
                            />
                          </TableCell>
                          <TableCell>{p.name}</TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground">
                            {p.module}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
