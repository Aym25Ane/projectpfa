import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Edit Order",
  description: "Edit order details, customer information, and order items",
}

export default async function WarehouseEditOrderLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:update")

  return <>{children}</>
}
