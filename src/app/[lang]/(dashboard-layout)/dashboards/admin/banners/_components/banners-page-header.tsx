"use client"

import Link from "next/link"
import { PanelsTopLeft, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"

export function BannersPageHeader() {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
          <PanelsTopLeft className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Banners</h1>
          <p className="text-muted-foreground">
            Manage seller content hub carousel banners
          </p>
        </div>
      </div>
      <PermissionGate permission="content:create">
        <Button asChild>
          <Link href="/dashboards/admin/banners/new">
            <Plus className="mr-2 size-4" />
            New Banner
          </Link>
        </Button>
      </PermissionGate>
    </div>
  )
}
