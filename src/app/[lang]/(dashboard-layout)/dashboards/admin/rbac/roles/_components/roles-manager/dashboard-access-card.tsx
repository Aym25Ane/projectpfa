"use client"

import type { DashboardMeta } from "./types"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"

interface DashboardAccessCardProps {
  dashboards: DashboardMeta[]
  permissionSelection: Set<string>
  onToggle: (permissionId: string, enabled: boolean) => void
  isPending: boolean
  onShowPermissions: () => void
  disabled?: boolean
  canManagePermissions: boolean
}

export function DashboardAccessCard({
  dashboards,
  permissionSelection,
  onToggle,
  isPending,
  onShowPermissions,
  disabled = false,
  canManagePermissions,
}: DashboardAccessCardProps) {
  const showEmptyState = dashboards.length === 0

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Dashboard visibility</CardTitle>
        <p className="text-sm text-muted-foreground">
          Choose which dashboards appear for users assigned to this role.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div
          className={cn(
            "relative",
            disabled && !showEmptyState && "pointer-events-none opacity-50"
          )}
        >
          {showEmptyState ? (
            <div className="rounded-lg border bg-muted/40 p-6 text-sm text-muted-foreground">
              No dashboard permissions are available yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {dashboards.map(
                ({ permission, label, description, icon: Icon }) => {
                  const isEnabled = permissionSelection.has(permission.id)
                  return (
                    <div
                      key={permission.id}
                      className={cn(
                        "flex h-full flex-col justify-between rounded-lg border p-4 transition",
                        isEnabled && "border-primary/60 bg-primary/5 shadow-sm"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="rounded-md border bg-background p-2">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium">{label}</p>
                            <p className="text-xs text-muted-foreground">
                              {description}
                            </p>
                          </div>
                        </div>
                        <Switch
                          checked={isEnabled}
                          onCheckedChange={(checked) =>
                            onToggle(permission.id, !!checked)
                          }
                          disabled={isPending || disabled}
                        />
                      </div>
                    </div>
                  )
                }
              )}
            </div>
          )}
          {disabled && !showEmptyState && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-background/70 text-sm text-muted-foreground">
              Select a role to manage dashboard access.
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={onShowPermissions}
          disabled={disabled || !canManagePermissions}
        >
          Manage detailed permissions
        </Button>
        {!disabled && !canManagePermissions && (
          <p className="text-xs text-muted-foreground">
            Select at least one dashboard to unlock granular permissions.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
