import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { TeamOverview } from "./_components/team-overview"
import { Shell } from "@/components/shell"

interface TeamPageProps {
  params: Promise<{
    lang: string
  }>
}

export async function generateMetadata({ params }: TeamPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const _dictionary = await getDictionary(locale)

  return {
    title: "Team Management",
    description: "Manage your team members and their roles",
  }
}

export default async function TeamPage({ params }: TeamPageProps) {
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

  // Check team management permission
  const hasTeamAccess = await hasPermission(session.user.id, "team:manage")
  if (!hasTeamAccess) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  const dictionary = await getDictionary(locale)

  return (
    <Shell className="gap-2 pb-10">
      <TeamOverview dictionary={dictionary} locale={locale} />
    </Shell>
  )
}
