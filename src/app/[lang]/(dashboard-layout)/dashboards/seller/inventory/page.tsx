import { Suspense } from "react"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { InventoryContent } from "./_components/inventory-content"

export const metadata: Metadata = {
  title: "Product Inventory",
  description: "Browse and request products from available warehouses",
}

interface SellerInventoryPageProps {
  params: Promise<{ lang: string }>
}

export default async function SellerInventoryPage({
  params,
}: SellerInventoryPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const dictionary = await getDictionary(locale)

  const inventoryDict = dictionary.sellerDashboard.inventory

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Content with Suspense */}
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="grid gap-4 sm:gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-24 bg-muted animate-pulse rounded-lg"
                />
              ))}
            </div>
          </div>
        }
      >
        <InventoryContent dictionary={inventoryDict} locale={locale} />
      </Suspense>
    </div>
  )
}
