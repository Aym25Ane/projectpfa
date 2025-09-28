import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { hasPermission } from "@/lib/rbac"
import { ProfileOverview, ProfileSections } from "@/components/dashboards/profile"
import { getUserProfile, getProfileStats } from "@/components/dashboards/profile/_lib/queries"

export const metadata: Metadata = {
  title: "My Profile",
  description: "View and manage your profile information",
}

export default async function SellerProfilePage() {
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
  const [user, stats] = await Promise.all([getUserProfile(session.user.id), getProfileStats(session.user.id)])

  if (!user) {
    redirect("/en/pages/not-found-404")
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="space-y-8">
          {/* Profile Overview */}
          <ProfileOverview user={user} stats={stats} isEditable={true} />

          {/* Detailed Sections */}
          <ProfileSections user={user}  />
        </div>
      </div>
    </div>
  )
}
