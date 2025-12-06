import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { getUserPermissions, hasPermission } from "@/lib/rbac"

import { DashboardLayoutWrapper } from "@/components/layout/dashboard-layout-wrapper"

export default async function SellerDashboardLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  // RBAC gate: require seller dashboard access
  const session = await auth()
  const userId = session?.user?.id
  const allowed = userId
    ? await hasPermission(userId, "dashboard:seller:access")
    : false
  if (!allowed) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  // Get user permissions for navigation filtering
  const permissionSet = userId
    ? await getUserPermissions(userId)
    : new Set<string>()
  const permissions = Array.from(permissionSet)

  const dictionary = await getDictionary(locale)

  return (
    <DashboardLayoutWrapper dictionary={dictionary} permissions={permissions}>
      {children}
    </DashboardLayoutWrapper>
  )
}
