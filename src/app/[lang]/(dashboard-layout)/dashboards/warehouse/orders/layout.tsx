import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseOrdersLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseOrdersLayout({
  children,
  params,
}: WarehouseOrdersLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:view")

  return children
}
