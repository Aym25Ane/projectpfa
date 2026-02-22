import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseCreateOrderLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseCreateOrderLayout({
  children,
  params,
}: WarehouseCreateOrderLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:create")

  return children
}
