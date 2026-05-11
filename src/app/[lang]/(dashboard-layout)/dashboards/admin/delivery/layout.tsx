import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { DashboardDeliveryI18nProvider } from "@/components/delivery/dashboard-delivery-i18n-provider"

interface AdminDeliveryLayoutProps {
  children: ReactNode
  params: Promise<{ lang: string }>
}

export default async function AdminDeliveryLayout({
  children,
  params,
}: AdminDeliveryLayoutProps) {
  const { lang } = await params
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
