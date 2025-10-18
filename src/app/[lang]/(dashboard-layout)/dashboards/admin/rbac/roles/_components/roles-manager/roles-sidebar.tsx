"use client"

import type { FormEvent } from "react"
import type { Role } from "./types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"

interface RolesSidebarProps {
  roles: Role[]
  filteredRoles: Role[]
  selectedRoleId?: string
  filter: string
  onFilterChange: (value: string) => void
  onSelectRole: (role: Role) => void
  onCreateRole: (event: FormEvent<HTMLFormElement>) => void
  isPending: boolean
}

export function RolesSidebar({
  roles,
  filteredRoles,
  selectedRoleId,
  filter,
  onFilterChange,
  onSelectRole,
  onCreateRole,
  isPending,
}: RolesSidebarProps) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle>Roles</CardTitle>
        <CardDescription>
          Search, select, and create roles. System roles are locked by default.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Input
          placeholder="Filter roles…"
          value={filter}
          onChange={(event) => onFilterChange(event.target.value)}
          aria-label="Filter roles"
        />

        <div className="rounded-lg border bg-muted/40">
          <ScrollArea className="h-[340px]">
            <div className="space-y-1 p-2 pr-4">
              {filteredRoles.length === 0 ? (
                <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">
                  {roles.length === 0
                    ? "No roles yet — create one below."
                    : "No roles match your filter."}
                </div>
              ) : (
                filteredRoles.map((role) => {
                  const isActive = selectedRoleId === role.id
                  const assignedUsers = role.users.length

                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => onSelectRole(role)}
                      className={cn(
                        "w-full rounded-md px-3 py-2 text-left transition",
                        "hover:bg-background",
                        isActive &&
                          "border border-primary/40 bg-background shadow-sm"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="space-y-1">
                          <p className="font-medium capitalize">{role.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {role.description ?? "No description"}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 text-xs">
                          {role.isSystem && (
                            <Badge variant="secondary" className="uppercase">
                              System
                            </Badge>
                          )}
                          <Badge variant="outline">
                            {assignedUsers === 1
                              ? "1 user"
                              : `${assignedUsers} users`}
                          </Badge>
                        </div>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </ScrollArea>
        </div>

        <Separator />

        <form onSubmit={onCreateRole} className="space-y-3">
          <div>
            <Label htmlFor="role-name">Create new role</Label>
            <p className="text-xs text-muted-foreground">
              Start with the basics. You can configure access after saving.
            </p>
          </div>
          <Input
            id="role-name"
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
          <Button type="submit" className="w-full" disabled={isPending}>
            Create role
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
