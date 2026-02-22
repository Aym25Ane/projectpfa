import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseDeliveryRequestsLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseDeliveryRequestsLayout({
  children,
  params,
}: WarehouseDeliveryRequestsLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "delivery:approve-requests")

  return children
}
