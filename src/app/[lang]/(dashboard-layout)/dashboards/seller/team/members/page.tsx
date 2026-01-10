import { redirect } from "next/navigation"
import { getSellerTeamMembers } from "@/actions/seller-team/members"
import { getSellerTeamRoles } from "@/actions/seller-team/roles"
import { auth } from "@/auth"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { TeamMembersManager } from "./_components/team-members-manager"
import { Shell } from "@/components/shell"

interface TeamMembersPageProps {
  params: Promise<{
    lang: string
  }>
}

export async function generateMetadata({ params }: TeamMembersPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const _dictionary = await getDictionary(locale)

  return {
    title: "Team Members",
    description: "Manage your team members",
  }
}

export default async function TeamMembersPage({
  params,
}: TeamMembersPageProps) {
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

  // Fetch members and roles
  const [membersResult, rolesResult] = await Promise.all([
    getSellerTeamMembers(),
    getSellerTeamRoles(),
  ])

  if (
    !membersResult.success ||
    !rolesResult.success ||
    !membersResult.data ||
    !rolesResult.data
  ) {
    redirect(`/${locale}/pages/error-500`)
  }

  const dictionary = await getDictionary(locale)

  return (
    <Shell className="gap-2 pb-10">
      <TeamMembersManager
        initialMembers={membersResult.data}
        roles={rolesResult.data}
        dictionary={dictionary}
        locale={locale}
      />
    </Shell>
  )
}
