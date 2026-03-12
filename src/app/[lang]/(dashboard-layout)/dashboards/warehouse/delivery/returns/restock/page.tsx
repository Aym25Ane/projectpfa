import { redirect } from "next/navigation"
import { getRestockCopy } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/returns/restock/_lib/restock-translations"
import { PackageCheck } from "lucide-react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"
import { resolveLocaleParam } from "@/lib/locale"

import { RestockPageClient } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/returns/restock/_components/restock-page-client"
import { getCurrentUserWarehouseId } from "../../../_lib/warehouse-context"

interface WarehouseRestockPageProps {
  params: Promise<{ lang: string }>
}

export default async function WarehouseRestockPage(
  props: WarehouseRestockPageProps
) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)

  await enforcePagePermission(locale, "delivery:returns:restock")

  const warehouseId = await getCurrentUserWarehouseId()
  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  const copy = getRestockCopy(locale)

  return (
    <RestockPageClient
      copy={copy}
      scopeWarehouseId={warehouseId}
      backHref={`/${locale}/dashboards/warehouse/delivery/returns`}
      headerIcon={<PackageCheck className="h-6 w-6" />}
    />
  )
}
