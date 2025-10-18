"use client"

import type { FormEvent } from "react"
import type { Role } from "./types"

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

interface RoleOverviewCardProps {
  selectedRole: Role | null
  isPending: boolean
  onUpdate: (event: FormEvent<HTMLFormElement>) => void
  onDelete: () => void
  onResetFilters: () => void
}

export function RoleOverviewCard({
  selectedRole,
  isPending,
  onUpdate,
  onDelete,
  onResetFilters,
}: RoleOverviewCardProps) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle>Role overview</CardTitle>
        <CardDescription>
          Update key details and manage lifecycle for the selected role.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!selectedRole ? (
          <div className="flex h-32 flex-col items-center justify-center text-sm text-muted-foreground">
            Select or create a role to begin.
          </div>
        ) : (
          <form
            key={selectedRole.id}
            onSubmit={onUpdate}
            className="grid gap-4 md:grid-cols-[minmax(0,1fr),minmax(0,1fr)]"
          >
            <div className="space-y-2">
              <Label htmlFor="role-name-edit">Role name</Label>
              <Input
                id="role-name-edit"
                name="name"
                defaultValue={selectedRole.name}
                disabled={isPending || selectedRole.isSystem}
              />
              {selectedRole.isSystem && (
                <p className="text-xs text-muted-foreground">
                  System roles cannot be renamed.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="role-description-edit">Description</Label>
              <Input
                id="role-description-edit"
                name="description"
                defaultValue={selectedRole.description ?? ""}
                disabled={isPending}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 md:col-span-2">
              <Badge variant="outline" className="uppercase">
                {selectedRole.isSystem ? "System role" : "Custom role"}
              </Badge>
              <Badge variant="secondary">
                {selectedRole.users.length === 1
                  ? "1 assigned user"
                  : `${selectedRole.users.length} assigned users`}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" disabled={isPending}>
                Save details
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={onResetFilters}
              >
                Reset access filters
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={onDelete}
                disabled={isPending || selectedRole.isSystem}
              >
                Delete role
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
