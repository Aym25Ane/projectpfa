import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehousePosSalesLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehousePosSalesLayout({
  children,
  params,
}: WarehousePosSalesLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "pos:access")

  return children
}
