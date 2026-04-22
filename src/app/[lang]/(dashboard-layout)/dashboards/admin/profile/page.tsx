import * as React from "react"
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
import { Shell } from "@/components/shell"

export const metadata: Metadata = {
  title: "My Profile",
  description: "View and manage your profile information",
}

interface AdminProfilePageProps {
  params: Promise<{ lang: string }>
}

export default async function AdminProfilePage({
  params,
}: AdminProfilePageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const session = await auth()

  if (!session?.user?.id) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  // Check admin permissions
  const hasAdminAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAdminAccess) {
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
    <Shell className="gap-4 pb-10">
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {profileDict.pageTitle}
            </h1>
            <p className="text-muted-foreground">
              {profileDict.adminPageDescription}
            </p>
          </div>
        </div>

        {/* Profile Overview */}
        <ProfileOverview
          user={user}
          stats={stats}
          dictionary={profileDict}
          locale={locale}
          isEditable={true}
        />

        {/* Detailed Sections */}
        <ProfileSections user={user} dictionary={profileDict} locale={locale} />
      </div>
    </Shell>
  )
}
