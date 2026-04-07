import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { getUserProfile } from "@/components/dashboards/profile/_lib/queries"
import SettingsPage from "@/components/dashboards/settings/page"
import { Shell } from "@/components/shell"

interface SellerSettingsPageProps {
  params: Promise<{
    lang: string
  }>
}

export async function generateMetadata({ params }: SellerSettingsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return {
    title: dictionary.sellerDashboard.settings.pageTitle,
    description: dictionary.sellerDashboard.settings.pageDescription,
  }
}

export default async function SellerSettingsPage({
  params,
}: SellerSettingsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const session = await auth()

  if (!session?.user?.id) {
    redirect(`/${locale}/sign-in`)
  }

  // Check seller permissions
  const hasSellerAccess = await hasPermission(
    session.user.id,
    "dashboard:seller:access"
  )
  if (!hasSellerAccess) {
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
    <Shell className="gap-2 pb-10">
      <SettingsPage
        user={user}
        dictionary={dictionary.sellerDashboard.settings}
        locale={locale}
      />
    </Shell>
  )
}
