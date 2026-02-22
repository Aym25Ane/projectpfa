import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseIncomingStockRequestDetailLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseIncomingStockRequestDetailLayout({
  children,
  params,
}: WarehouseIncomingStockRequestDetailLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "stock-requests:approve")

  return children
}
