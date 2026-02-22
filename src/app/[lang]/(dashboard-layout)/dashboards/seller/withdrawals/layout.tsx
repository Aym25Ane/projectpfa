import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface SellerWithdrawalsLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function SellerWithdrawalsLayout({
  children,
  params,
}: SellerWithdrawalsLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "withdrawals:view")

  return children
}
