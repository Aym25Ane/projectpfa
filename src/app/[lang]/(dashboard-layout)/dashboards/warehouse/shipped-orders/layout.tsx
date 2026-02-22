import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseShippedOrdersLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseShippedOrdersLayout({
  children,
  params,
}: WarehouseShippedOrdersLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:view")

  return children
}
