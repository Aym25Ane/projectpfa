import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseTransferLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseTransferLayout({
  children,
  params,
}: WarehouseTransferLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "stock:transfer")

  return children
}
