import * as React from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Shell } from "@/components/shell"
import {
  MarketingAssetsFilters,
  MarketingAssetsList,
  MarketingAssetsPageHeader,
} from "./_components"
import { getMarketingAssets } from "./_lib/queries"
import { getMarketingAssetsSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface MarketingAssetsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function MarketingAssetsPage({
  params,
  searchParams,
}: MarketingAssetsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const resolved = await searchParams
  const search = getMarketingAssetsSchema.parse({
    ...resolved,
    per_page: 24,
  })

  const [result, dictionary] = await Promise.all([
    getMarketingAssets(search),
    getDictionary(locale),
  ])

  const marketingAssetsDict =
    (dictionary as any).adminDashboard?.marketingAssets || {}

  return (
    <Shell className="gap-6">
      <MarketingAssetsPageHeader dictionary={marketingAssetsDict} />
      <MarketingAssetsFilters dictionary={marketingAssetsDict} />
      <MarketingAssetsList
        items={result.data}
        dictionary={marketingAssetsDict}
      />
    </Shell>
  )
}
