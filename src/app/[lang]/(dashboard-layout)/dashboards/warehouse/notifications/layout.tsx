import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseNotificationsLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseNotificationsLayout({
  children,
  params,
}: WarehouseNotificationsLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "notifications:view")

  return children
}
