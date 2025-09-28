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

export default async function SellerSettingsPage() {
  const session = await auth()
  
  if (!session?.user?.id) {
    redirect("/en/sign-in")
  }

  // Check seller permissions
  const hasSellerAccess = await hasPermission(session.user.id, "dashboard:seller:access")
  if (!hasSellerAccess) {
    redirect("/en/pages/unauthorized-401")
  }

  // Fetch user data
  const user = await getUserProfile(session.user.id)
  if (!user) {
    redirect("/en/pages/not-found-404")
  }

  return (
    <Shell className="gap-2 pb-10">
        <SettingsPage user={user} />
    </Shell>
  )
}
