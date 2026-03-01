import * as React from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { ApiSettingsForm } from "./_components/api-settings-form"
import { Shell } from "@/components/shell"
import { getDeliveryCompanyById } from "../../_lib/queries"

interface ApiSettingsPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function ApiSettingsPage(props: ApiSettingsPageProps) {
  const params = await props.params
  const companyId = parseInt(params.id)

  if (isNaN(companyId)) {
    notFound()
  }

  const company = await getDeliveryCompanyById(companyId)

  if (!company) {
    notFound()
  }

  return (
    <Shell className="gap-4 max-w-3xl">
      {/* Back button and title */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link
            href={ensureLocalizedPathname(
              `/dashboards/admin/delivery-companies/${companyId}`,
              params.lang
            )}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to {company.name}
          </Link>
        </Button>
      </div>

      <ApiSettingsForm company={company} />
    </Shell>
  )
}
