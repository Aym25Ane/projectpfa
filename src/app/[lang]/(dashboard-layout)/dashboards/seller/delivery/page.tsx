import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { Home, Truck } from "lucide-react"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Badge } from "@/components/ui/badge"
import { UnifiedDeliveryContent } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/unified-delivery-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { DashboardDeliveryI18nProvider } from "@/components/delivery/dashboard-delivery-i18n-provider"

type SearchParams = Record<string, string | string[] | undefined>

interface SellerDeliveryPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export default async function SellerDeliveryPage(
  props: SellerDeliveryPageProps
) {
  const [{ lang }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])

  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.sellerDashboard.deliveryPage

  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  return (
    <DashboardDeliveryI18nProvider
      locale={locale}
      dictionary={dictionary.delivery}
    >
    <Shell className="gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Truck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t.title}</h1>
            <p className="text-muted-foreground">{t.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="default" className="gap-1">
            <Home className="h-3 w-3" />
            {t.internal}
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <Truck className="h-3 w-3" />
            {t.external}
          </Badge>
        </div>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={4}
            cellWidths={[
              "4rem",
              "6rem",
              "10rem",
              "8rem",
              "12rem",
              "10rem",
              "8rem",
              "6rem",
              "5rem",
            ]}
            shrinkZero
          />
        }
      >
        <UnifiedDeliveryContent
          searchParams={searchParams}
          scopedSellerId={effectiveSellerId}
          orderBasePath="/dashboards/seller/orders"
          allowRowActions={false}
          dictionary={{
            table: t.table,
            columns: t.columns,
            types: t.types,
            cells: {
              ...t.cells,
              selectAll: t.cells.selectAll,
              selectRow: t.cells.selectRow,
            },
            actionBar: t.actionBar,
            statusLabels: dictionary.delivery.statusLabels,
          }}
        />
      </React.Suspense>
    </Shell>
    </DashboardDeliveryI18nProvider>
  )
}
