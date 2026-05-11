import * as React from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { UnifiedAddBLContent } from "../_components/unified-add-bl-content"
import { Shell } from "@/components/shell"
import {
  getNewInternalParcelCount,
  getNewInternalParcelsForBL,
} from "../_lib/internal-bl-actions"
import { getNewParcelCount, getNewParcelsForBL } from "../_lib/queries"
import {
  getSelfGenNewParcelCount,
  getSelfGenNewParcelsForBL,
} from "../_lib/self-generated-bl-actions"

export const dynamic = "force-dynamic"

async function AddBLPageContent({
  locale,
  dictionary,
}: {
  locale: string
  dictionary: Record<string, any>
}) {
  const [
    externalParcelCount,
    externalParcels,
    internalParcelCount,
    internalParcels,
    selfGenParcelCount,
    selfGenParcels,
  ] = await Promise.all([
    getNewParcelCount(),
    getNewParcelsForBL(),
    getNewInternalParcelCount(),
    getNewInternalParcelsForBL(),
    getSelfGenNewParcelCount(),
    getSelfGenNewParcelsForBL(),
  ])

  return (
    <UnifiedAddBLContent
      externalParcelCount={externalParcelCount}
      externalParcels={externalParcels}
      internalParcelCount={internalParcelCount}
      internalParcels={internalParcels}
      selfGenParcelCount={selfGenParcelCount}
      selfGenParcels={selfGenParcels}
      locale={locale}
      dictionary={dictionary}
    />
  )
}

export default async function AddBLPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.adminDashboard.bl

  return (
    <Shell className="gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{t.addPage.title}</h1>
        <p className="text-muted-foreground">{t.addPage.description}</p>
      </div>

      <React.Suspense
        fallback={
          <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
            <Card className="w-full max-w-lg p-6">
              <div className="text-center space-y-6">
                <Skeleton className="h-8 w-48 mx-auto" />
                <div className="grid grid-cols-2 gap-4">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
                <Skeleton className="h-24 w-32 mx-auto" />
                <Skeleton className="h-4 w-64 mx-auto" />
                <Skeleton className="h-10 w-full" />
              </div>
            </Card>
          </div>
        }
      >
        <AddBLPageContent locale={locale} dictionary={t.add} />
      </React.Suspense>
    </Shell>
  )
}
