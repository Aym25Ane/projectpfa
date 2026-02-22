import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseBlAddLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseBlAddLayout({
  children,
  params,
}: WarehouseBlAddLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "bl:manage")

  return children
}
