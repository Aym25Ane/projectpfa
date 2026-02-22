import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseBlLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseBlLayout({
  children,
  params,
}: WarehouseBlLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "bl:view")

  return children
}
