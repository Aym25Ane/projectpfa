import { Suspense } from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { hasPermission } from "@/lib/rbac"

import { Skeleton } from "@/components/ui/skeleton"
import { WhatsAppMessagingPage } from "./_components/whatsapp-messaging-page"
import { Shell } from "@/components/shell"
import { getMessagingPageData } from "./_lib/messaging-queries"

interface WhatsappRemindersPageProps {
  params: Promise<{ lang: string }>
}

function MessagingPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Stats skeleton */}
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      {/* Main content skeleton */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Skeleton className="h-[500px]" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-[350px]" />
          <Skeleton className="h-12" />
          <Skeleton className="h-[250px]" />
        </div>
      </div>
    </div>
  )
}

export default async function WhatsappRemindersPage({
  params,
}: WhatsappRemindersPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang) as LocaleType

  // Auth check
  const session = await auth()
  if (!session?.user?.id) {
    redirect(`/${locale}/auth/login`)
  }

  // Permission check
  const hasAccess = await hasPermission(
    session.user.id,
    "dashboard:admin:access"
  )
  if (!hasAccess) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  // Get dictionary
  const dictionary = await getDictionary(locale)
  const t = (dictionary.adminDashboard as Record<string, unknown>)
    ?.whatsappMessaging as Record<string, unknown> | undefined

  return (
    <Shell className="gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {(t?.pageTitle as string) || "WhatsApp Messages"}
        </h1>
        <p className="text-muted-foreground">
          {(t?.pageDescription as string) ||
            "Send stock updates and custom messages to WhatsApp groups"}
        </p>
      </div>
      <Suspense fallback={<MessagingPageSkeleton />}>
        <WhatsappMessagingPageContent locale={locale} />
      </Suspense>
    </Shell>
  )
}

async function WhatsappMessagingPageContent({
  locale,
}: {
  locale: LocaleType
}) {
  const [data, dictionary] = await Promise.all([
    getMessagingPageData(),
    getDictionary(locale),
  ])

  const t = (dictionary.adminDashboard as Record<string, unknown>)
    ?.whatsappMessaging as Record<string, unknown> | undefined

  return (
    <WhatsAppMessagingPage
      groups={data.groups}
      products={data.products}
      totalProducts={data.totalProducts}
      warehouses={data.warehouses}
      recentMessages={data.recentMessages}
      templates={data.templates}
      dictionary={t}
      locale={locale}
    />
  )
}
