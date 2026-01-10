import { redirect } from "next/navigation"
import {
  getDelegatablePermissions,
  getSellerTeamRoles,
} from "@/actions/seller-team/roles"
import { auth } from "@/auth"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { TeamRolesManager } from "./_components/team-roles-manager"
import { Shell } from "@/components/shell"

interface TeamRolesPageProps {
  params: Promise<{
    lang: string
  }>
}

export async function generateMetadata({ params }: TeamRolesPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const _dictionary = await getDictionary(locale)

  return {
    title: "Team Roles",
    description: "Manage roles and permissions for your team members",
  }
}

export default async function TeamRolesPage({ params }: TeamRolesPageProps) {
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

  // Fetch roles and delegatable permissions
  const [rolesResult, permissionsResult] = await Promise.all([
    getSellerTeamRoles(),
    getDelegatablePermissions(),
  ])

  if (
    !rolesResult.success ||
    !permissionsResult.success ||
    !rolesResult.data ||
    !permissionsResult.data
  ) {
    redirect(`/${locale}/pages/error-500`)
  }

  const dictionary = await getDictionary(locale)

  return (
    <Shell className="gap-2 pb-10">
      <TeamRolesManager
        initialRoles={rolesResult.data}
        delegatablePermissions={permissionsResult.data}
        dictionary={dictionary}
        locale={locale}
      />
    </Shell>
  )
}
