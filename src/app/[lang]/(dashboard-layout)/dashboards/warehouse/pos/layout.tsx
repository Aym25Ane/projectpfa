import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Point of Sale | Warehouse Dashboard",
  description: "In-store order management system for retail operations",
}

export default async function POSLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "pos:access")

  return <>{children}</>
}
