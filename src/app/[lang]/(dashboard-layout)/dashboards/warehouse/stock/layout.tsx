import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseStockLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseStockLayout({
  children,
  params,
}: WarehouseStockLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "warehouse-stock:view")

  return children
}
