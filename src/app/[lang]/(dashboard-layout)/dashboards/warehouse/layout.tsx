import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"
import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { hasPermission } from "@/lib/rbac"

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

  const dictionary = await getDictionary(params.lang)

  return <Layout dictionary={dictionary}>{children}</Layout>
}
