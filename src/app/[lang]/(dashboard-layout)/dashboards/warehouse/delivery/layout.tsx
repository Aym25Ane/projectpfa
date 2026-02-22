import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseDeliveryLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseDeliveryLayout({
  children,
  params,
}: WarehouseDeliveryLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "delivery:view")

  return children
}
