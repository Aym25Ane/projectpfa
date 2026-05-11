import type { ReactNode } from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { DashboardDeliveryI18nProvider } from "@/components/delivery/dashboard-delivery-i18n-provider"

interface WarehouseDeliveryLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function WarehouseDeliveryLayout({
  children,
  params,
}: WarehouseDeliveryLayoutProps) {
  const { lang } = await params
  await enforcePagePermission(lang, "delivery:view")
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return (
    <DashboardDeliveryI18nProvider
      locale={locale}
      dictionary={dictionary.delivery}
    >
      {children}
    </DashboardDeliveryI18nProvider>
  )
}
