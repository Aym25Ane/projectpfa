import * as React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { hasPermission } from "@/lib/rbac"
import { Shell } from "@/components/shell"
import SettingsPage from "@/components/dashboards/settings/page"
import { getUserProfile } from "@/components/dashboards/profile/_lib/queries"

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your account settings and preferences",
}

export default async function WarehouseSettingsPage() {
  const session = await auth()
  
  if (!session?.user?.id) {
    redirect("/en/sign-in")
  }

  // Check warehouse permissions
  const hasWarehouseAccess = await hasPermission(session.user.id, "dashboard:warehouse:access")
  if (!hasWarehouseAccess) {
    redirect("/en/pages/unauthorized-401")
  }

  // Fetch user data
  const user = await getUserProfile(session.user.id)
  if (!user) {
    redirect("/en/pages/not-found-404")
  }

  return (
    <Shell className="gap-4 pb-10">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
            <p className="text-muted-foreground">
              Manage your warehouse manager account settings and preferences
            </p>
          </div>
        </div>

        <SettingsPage user={user} />
      </div>
    </Shell>
  )
}
