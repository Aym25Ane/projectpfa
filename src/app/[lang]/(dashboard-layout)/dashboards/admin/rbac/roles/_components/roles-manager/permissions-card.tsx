"use client"

import type { Permission } from "./types"

import { cn } from "@/lib/utils"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { formatModuleLabel, formatPermissionLabel } from "./utils"

export interface PermissionModuleGroup {
  module: string
  permissions: Permission[]
}

interface PermissionsCardProps {
  modules: PermissionModuleGroup[]
  permissionSelection: Set<string>
  onToggle: (permissionId: string, enabled: boolean) => void
  query: string
  onQueryChange: (value: string) => void
  isPending: boolean
  hasChanges: boolean
  onSave: () => void
  onReset: () => void
  disabled?: boolean
}

export function PermissionsCard({
  modules,
  permissionSelection,
  onToggle,
  query,
  onQueryChange,
  isPending,
  hasChanges,
  onSave,
  onReset,
  disabled = false,
}: PermissionsCardProps) {
  const isEmpty = modules.length === 0

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Granular permissions</CardTitle>
        <p className="text-sm text-muted-foreground">
          Enable only what this role should see inside their dashboards.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">Fine-tune feature access</p>
            <p className="text-xs text-muted-foreground">
              Permissions are disabled until at least one dashboard is selected.
            </p>
          </div>
          <Input
            placeholder="Search permissions"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            className="w-full max-w-xs"
            disabled={disabled}
          />
        </div>

        <div
          className={cn(
            "relative rounded-lg border",
            disabled && "pointer-events-none opacity-50"
          )}
        >
          <ScrollArea className="h-[360px]">
            {isEmpty ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                No permissions match your search.
              </div>
            ) : (
              <Accordion
                type="multiple"
                defaultValue={modules.map((module) => module.module)}
              >
                {modules.map(({ module, permissions }) => (
                  <AccordionItem key={module} value={module}>
                    <AccordionTrigger className="px-4">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="capitalize">
                          {permissions.length}
                        </Badge>
                        <span className="text-sm font-medium">
                          {formatModuleLabel(module)}
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4">
                      <div className="space-y-3">
                        {permissions.map((permission) => (
                          <label
                            key={permission.id}
                            className="flex items-start justify-between gap-4 rounded-md border bg-muted/30 p-3 text-sm"
                          >
                            <div>
                              <p className="font-medium">
                                {formatPermissionLabel(permission.name)}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {permission.name}
                              </p>
                            </div>
                            <Checkbox
                              checked={permissionSelection.has(permission.id)}
                              onCheckedChange={(checked) =>
                                onToggle(permission.id, !!checked)
                              }
                              disabled={isPending}
                            />
                          </label>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </ScrollArea>
          {disabled && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-background/70 text-sm text-muted-foreground">
              Select at least one dashboard to manage permissions.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={onSave}
            disabled={isPending || !hasChanges || disabled}
          >
            Save access changes
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onReset}
            disabled={!hasChanges || isPending || disabled}
          >
            Reset
          </Button>
          {hasChanges ? (
            <Badge variant="destructive" className="uppercase">
              Unsaved changes
            </Badge>
          ) : (
            <Badge variant="outline" className="uppercase">
              Synced
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
