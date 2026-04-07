import type { Metadata } from "next"

import { enforcePagePermission } from "@/lib/enforce-page-permission"

export const metadata: Metadata = {
  title: "Admin Marketing Assets",
  description: "Create and manage seller marketing assets",
}

export default async function AdminMarketingAssetsLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  await enforcePagePermission(lang, "marketing-assets:manage")

  return <>{children}</>
}
