import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Marketing Assets",
  description: "Visual marketing board for seller campaigns",
}

export default async function SellerMarketingAssetsLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "marketing-assets:view")

  return <>{children}</>
}
