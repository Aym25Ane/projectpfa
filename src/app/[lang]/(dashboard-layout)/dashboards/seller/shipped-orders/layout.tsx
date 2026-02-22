import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface SellerShippedOrdersLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function SellerShippedOrdersLayout({
  children,
  params,
}: SellerShippedOrdersLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:view")

  return children
}
