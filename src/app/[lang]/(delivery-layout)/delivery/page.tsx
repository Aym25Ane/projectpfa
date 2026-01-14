import { Suspense } from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { resolveLocaleParam } from "@/lib/locale"

import { DeliveryHome } from "./_components/delivery-home"
import { DeliveryHomeSkeleton } from "./_components/delivery-home-skeleton"

export default async function DeliveryPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const session = await auth()

  if (!session?.user) {
    redirect(`/${locale}/sign-in`)
  }

  return (
    <Suspense fallback={<DeliveryHomeSkeleton />}>
      <DeliveryHome locale={locale} />
    </Suspense>
  )
}
