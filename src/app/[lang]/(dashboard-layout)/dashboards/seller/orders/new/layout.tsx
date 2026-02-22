import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface SellerNewOrderLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function SellerNewOrderLayout({
  children,
  params,
}: SellerNewOrderLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "orders:create")

  return children
}
