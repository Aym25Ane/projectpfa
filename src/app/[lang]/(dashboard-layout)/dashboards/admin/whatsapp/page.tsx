import { Suspense } from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { WhatsAppAdminPage } from "./_components/whatsapp-admin-page"
import { WhatsAppAdminSkeleton } from "./_components/whatsapp-admin-skeleton"
import { Shell } from "@/components/shell"
import {
  getSellersWithPhones,
  getWhatsAppConfig,
  getWhatsAppGroups,
  getWhatsAppStats,
} from "./_lib/queries"

interface WhatsAppPageProps {
  params: Promise<{ lang: string }>
}

export async function generateMetadata({
  params,
}: WhatsAppPageProps): Promise<Metadata> {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const _dictionary = await getDictionary(locale)

  return {
    title: "WhatsApp Configuration",
    description:
      "Configure WhatsApp integration and monitor messaging activity",
  }
}

export default async function WhatsAppPage({ params }: WhatsAppPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const session = await auth()

  if (!session?.user?.id) {
    redirect(`/${locale}/sign-in`)
  }

  // Check admin permissions
  const hasAdminAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAdminAccess) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  const canManageAutomation = await hasPermission(
    session.user.id,
    "automation:manage"
  )
  if (!canManageAutomation) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  // Fetch data
  const [config, stats, groups, sellers] = await Promise.all([
    getWhatsAppConfig(),
    getWhatsAppStats(),
    getWhatsAppGroups(),
    getSellersWithPhones(),
  ])

  return (
    <Shell className="gap-2 ">
      <Suspense fallback={<WhatsAppAdminSkeleton />}>
        <WhatsAppAdminPage
          config={config}
          stats={stats}
          groups={groups}
          sellers={sellers}
          locale={locale}
        />
      </Suspense>
    </Shell>
  )
}
