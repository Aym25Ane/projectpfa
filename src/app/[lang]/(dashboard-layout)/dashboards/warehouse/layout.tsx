import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"
import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { hasPermission } from "@/lib/rbac"
import { db } from "@/lib/prisma"

import { Layout } from "@/components/layout"

export default async function WarehouseDashboardLayout(props: {
  children: ReactNode
  params: Promise<{ lang: LocaleType }>
}) {
  const params = await props.params
  const { children } = props

  // RBAC gate: require warehouse dashboard access
  const session = await auth()
  const userId = session?.user?.id
  const allowed = userId
    ? await hasPermission(userId, "dashboard:warehouse:access")
    : false
  if (!allowed) {
    redirect(`/${params.lang}/pages/unauthorized-401`)
  }

  // Additional security: Check if user has an assigned warehouse
  if (userId) {
    const warehouse = await db.warehouse.findUnique({
      where: { 
        managerId: userId,
        isActive: true 
      },
    })

    // If no warehouse assigned, redirect to dedicated page outside dashboard
    if (!warehouse) {
      redirect(`/${params.lang}/pages/warehouse-not-assigned`)
    }
  }

  const dictionary = await getDictionary(params.lang)

  return <Layout dictionary={dictionary}>{children}</Layout>
}
