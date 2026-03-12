import { PackageCheck } from "lucide-react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"
import { resolveLocaleParam } from "@/lib/locale"

import { RestockPageClient } from "./_components/restock-page-client"
import { getRestockCopy } from "./_lib/restock-translations"

interface RestockPageProps {
  params: Promise<{ lang: string }>
}

export default async function RestockPage(props: RestockPageProps) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)

  await enforcePagePermission(locale, "delivery:returns:restock")

  const copy = getRestockCopy(locale)

  return (
    <RestockPageClient
      copy={copy}
      backHref={`/${locale}/dashboards/admin/delivery/returns`}
      headerIcon={<PackageCheck className="h-6 w-6" />}
    />
  )
}
