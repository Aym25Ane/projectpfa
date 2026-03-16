"use client"

import Link from "next/link"
import { Newspaper, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"

export function ContentPageHeader() {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
          <Newspaper className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Content Hub</h1>
          <p className="text-muted-foreground">
            Manage announcements, educational posts, and video tutorials
          </p>
        </div>
      </div>
      <PermissionGate permission="content:create">
        <Button asChild>
          <Link href="/dashboards/admin/content/new">
            <Plus className="mr-2 size-4" />
            New Content
          </Link>
        </Button>
      </PermissionGate>
    </div>
  )
}
