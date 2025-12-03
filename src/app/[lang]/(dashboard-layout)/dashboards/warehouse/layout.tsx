import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { Layout } from "@/components/layout"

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

  const dictionary = await getDictionary(locale)

  return <Layout dictionary={dictionary}>{children}</Layout>
}
