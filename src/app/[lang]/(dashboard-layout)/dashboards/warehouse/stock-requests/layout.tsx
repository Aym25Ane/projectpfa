import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseStockRequestsLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseStockRequestsLayout({
  children,
  params,
}: WarehouseStockRequestsLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "stock-requests:view")

  return children
}
