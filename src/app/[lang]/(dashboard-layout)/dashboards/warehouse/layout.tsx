import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"
import { getUserPermissions, hasPermission } from "@/lib/rbac"

import { DashboardLayoutWrapper } from "@/components/layout/dashboard-layout-wrapper"

export default async function WarehouseDashboardLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  // RBAC gate: require warehouse dashboard access
  const session = await auth()
  const userId = session?.user?.id
  const allowed = userId
    ? await hasPermission(userId, "dashboard:warehouse:access")
    : false
  if (!allowed) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  // Additional security: Check if user has an assigned warehouse
  if (userId) {
    const warehouse = await db.warehouse.findFirst({
      where: {
        managers: {
          some: { id: userId },
        },
        isActive: true,
      },
    })

    // If no warehouse assigned, redirect to dedicated page outside dashboard
    if (!warehouse) {
      redirect(`/${locale}/pages/warehouse-not-assigned`)
    }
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
