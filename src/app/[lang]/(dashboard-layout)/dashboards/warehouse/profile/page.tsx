import * as React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { hasPermission } from "@/lib/rbac"
import { Shell } from "@/components/shell"
import { ProfileOverview, ProfileSections } from "@/components/dashboards/profile"
import { getUserProfile, getProfileStats } from "@/components/dashboards/profile/_lib/queries"

export const metadata: Metadata = {
  title: "My Profile",
  description: "View and manage your profile information",
}

export default async function WarehouseProfilePage() {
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
  const [user, stats] = await Promise.all([
    getUserProfile(session.user.id),
    getProfileStats(session.user.id)
  ])

  if (!user) {
    redirect("/en/pages/not-found-404")
  }

  return (
    <Shell className="gap-4 pb-10">
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
            <p className="text-muted-foreground">
              Manage your warehouse manager profile and account settings
            </p>
          </div>
        </div>

        {/* Profile Overview */}
        <ProfileOverview 
          user={user} 
          stats={stats}
          isEditable={true}
        />

        {/* Detailed Sections */}
        <ProfileSections 
          user={user}
        />
      </div>
    </Shell>
  )
}
