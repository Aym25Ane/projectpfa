import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import {
  ProfileOverview,
  ProfileSections,
} from "@/components/dashboards/profile"
import {
  getProfileStats,
  getUserProfile,
} from "@/components/dashboards/profile/_lib/queries"

export const metadata: Metadata = {
  title: "My Profile",
  description: "View and manage your profile information",
}

interface SellerProfilePageProps {
  params: Promise<{ lang: string }>
}

export default async function SellerProfilePage({
  params,
}: SellerProfilePageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const session = await auth()

  if (!session?.user?.id) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  // Check seller permissions
  const hasSellerAccess = await hasPermission(
    session.user.id,
    "dashboard:seller:access"
  )
  if (!hasSellerAccess) {
    redirect(ensureLocalizedPathname("/pages/unauthorized-401", locale))
  }

  // Fetch data in parallel
  const [dictionary, user, stats] = await Promise.all([
    getDictionary(locale),
    getUserProfile(session.user.id),
    getProfileStats(session.user.id),
  ])

  if (!user) {
    redirect(ensureLocalizedPathname("/pages/not-found-404", locale))
  }

  const profileDict = dictionary.sellerDashboard.profile

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="space-y-8">
          {/* Profile Overview */}
          <ProfileOverview
            user={user}
            stats={stats}
            dictionary={profileDict}
            locale={locale}
            isEditable={true}
          />

          {/* Detailed Sections */}
          <ProfileSections
            user={user}
            dictionary={profileDict}
            locale={locale}
          />
        </div>
      </div>
    </div>
  )
}
