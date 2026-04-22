import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { getUserProfile } from "@/components/dashboards/profile/_lib/queries"
import SettingsPage from "@/components/dashboards/settings/page"
import { Shell } from "@/components/shell"

interface AdminSettingsPageProps {
  params: Promise<{
    lang: string
  }>
}

export async function generateMetadata({ params }: AdminSettingsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return {
    title: dictionary.sellerDashboard.settings.pageTitle,
    description: dictionary.sellerDashboard.settings.adminPageDescription,
  }
}

export default async function AdminSettingsPage({
  params,
}: AdminSettingsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const session = await auth()

  if (!session?.user?.id) {
    redirect(`/${locale}/sign-in`)
  }

  // Check admin permissions
  const hasAdminAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAdminAccess) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  // Fetch user data and dictionary in parallel
  const [user, dictionary] = await Promise.all([
    getUserProfile(session.user.id),
    getDictionary(locale),
  ])

  if (!user) {
    redirect(`/${locale}/pages/not-found-404`)
  }

  return (
    <Shell className="gap-4 pb-10">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {dictionary.sellerDashboard.settings.pageTitle}
            </h1>
            <p className="text-muted-foreground">
              {dictionary.sellerDashboard.settings.adminPageDescription}
            </p>
          </div>
        </div>

        <SettingsPage
          user={user}
          dictionary={dictionary.sellerDashboard.settings}
          locale={locale}
        />
      </div>
    </Shell>
  )
}
