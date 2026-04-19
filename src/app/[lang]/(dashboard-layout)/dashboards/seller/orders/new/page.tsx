import * as React from "react"
import { Suspense } from "react"

import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"

import { SellerOrderCreation } from "./_components/seller-order-creation"
import { Shell } from "@/components/shell"

export default async function SellerCreateOrderPage({
  params,
}: {
  params: Promise<{ lang: LocaleType }>
}) {
  const { lang: locale } = await params
  const dictionary = await getDictionary(locale)

  const pageDictionary = dictionary.sellerDashboard.orders?.create

  return (
    <Shell className="gap-4 md:gap-6">
      <h1 className="text-xl font-bold tracking-tight md:text-2xl">
        {pageDictionary?.pageTitle ?? "Create New Order"}
      </h1>

      <Suspense fallback={<CreateOrderPageSkeleton />}>
        <SellerOrderCreation dictionary={pageDictionary} locale={locale} />
      </Suspense>
    </Shell>
  )
}

function CreateOrderPageSkeleton() {
  return (
    <div className="space-y-4">
      {/* Routing hint skeleton */}
      <div className="h-16 animate-pulse rounded-lg bg-muted" />
      {/* Customer form skeleton */}
      <div className="space-y-3 rounded-lg border p-4">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded bg-muted" />
      </div>
      {/* Products skeleton */}
      <div className="h-48 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}
