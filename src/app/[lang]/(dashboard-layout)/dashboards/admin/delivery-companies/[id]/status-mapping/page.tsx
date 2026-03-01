import * as React from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Settings2 } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { StatusMappingContent } from "./_components/status-mapping-content"
import { Shell } from "@/components/shell"
import { getDeliveryCompanyById } from "../../_lib/queries"

interface StatusMappingPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function StatusMappingPage(props: StatusMappingPageProps) {
  const params = await props.params
  const companyId = parseInt(params.id)

  if (isNaN(companyId)) {
    notFound()
  }

  // Get company details
  const company = await getDeliveryCompanyById(companyId)

  if (!company) {
    notFound()
  }

  return (
    <Shell className="gap-4">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link
              href={ensureLocalizedPathname(
                `/dashboards/admin/delivery-companies/${companyId}`,
                params.lang
              )}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Company
            </Link>
          </Button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Settings2 className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Status Mapping</h1>
            <p className="text-muted-foreground">
              Configure how {company.name}&apos;s statuses map to your internal
              delivery statuses
            </p>
          </div>
        </div>
      </div>

      {/* Status Mapping Content */}
      <React.Suspense
        fallback={
          <div className="flex h-96 items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        }
      >
        <StatusMappingContent
          companyId={companyId}
          companyName={company.name}
        />
      </React.Suspense>
    </Shell>
  )
}
