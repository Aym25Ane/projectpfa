import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Seller Inventory",
  description:
    "Browse available products from warehouses and manage your stock requests",
  keywords: ["inventory", "products", "warehouse", "stock", "seller"],
}

export default async function SellerInventoryLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "inventory:view")

  return <>{children}</>
}
