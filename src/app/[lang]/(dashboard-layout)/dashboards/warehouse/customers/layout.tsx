import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseCustomersLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseCustomersLayout({
  children,
  params,
}: WarehouseCustomersLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "customers:view")

  return children
}
