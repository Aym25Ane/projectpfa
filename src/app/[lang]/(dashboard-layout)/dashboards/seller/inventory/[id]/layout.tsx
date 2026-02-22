import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Product Details",
  description:
    "View detailed information about inventory products including variants and stock levels",
}

export default async function ProductDetailLayout({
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
