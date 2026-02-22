import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseCashLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseCashLayout({
  children,
  params,
}: WarehouseCashLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "pos:access")

  return children
}
