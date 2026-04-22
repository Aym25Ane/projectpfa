import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Create Stock Request",
  description:
    "Create a new stock request from main warehouse or other warehouses",
}

export default async function CreateStockRequestLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "stock-requests:create")

  return <>{children}</>
}
