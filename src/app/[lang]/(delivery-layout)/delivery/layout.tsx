import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { DeliveryLayoutWrapper } from "./_components/delivery-layout-wrapper"

export default async function DeliveryLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  // RBAC gate: require delivery dashboard access
  const session = await auth()
  const userId = session?.user?.id
  const allowed = userId
    ? await hasPermission(userId, "dashboard:delivery:access")
    : false

  if (!allowed) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  return (
    <DeliveryLayoutWrapper locale={locale} dictionary={dictionary.delivery}>
      {children}
    </DeliveryLayoutWrapper>
  )
}
