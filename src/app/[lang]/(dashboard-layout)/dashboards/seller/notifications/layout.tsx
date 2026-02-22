import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface SellerNotificationsLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function SellerNotificationsLayout({
  children,
  params,
}: SellerNotificationsLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "notifications:view")

  return children
}
