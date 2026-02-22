import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

interface WarehouseSupportLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseSupportLayout({
  children,
  params,
}: WarehouseSupportLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "support:view")

  return children
}
