import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Stock Alerts",
  description: "Monitor low stock and out-of-stock items for your warehouse",
}

export default async function AlertsLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "alerts:view")

  return <>{children}</>
}
