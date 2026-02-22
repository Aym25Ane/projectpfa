import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface SellerSupportLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function SellerSupportLayout({
  children,
  params,
}: SellerSupportLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "support:view")

  return children
}
