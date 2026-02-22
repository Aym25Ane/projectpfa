import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface SellerOrdersLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function SellerOrdersLayout({
  children,
  params,
}: SellerOrdersLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:view")

  return children
}
