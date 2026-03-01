import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Building2, Settings2 } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { StatusesList } from "./_components/statuses-list"
import { Shell } from "@/components/shell"
import { getDeliveryCompanyWithStatuses } from "./_lib/queries"

interface StatusesPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function StatusesPage({ params }: StatusesPageProps) {
  const { id, lang } = await params
  const company = await getDeliveryCompanyWithStatuses(Number(id))

  return (
    <Shell className="gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link
              href={ensureLocalizedPathname(
                `/dashboards/admin/delivery-companies/${id}`,
                lang
              )}
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-muted-foreground" />
              <h1 className="text-2xl font-bold">{company.name}</h1>
              <Badge variant={company.isActive ? "default" : "secondary"}>
                {company.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              Manage external statuses for this delivery company
            </p>
          </div>
        </div>

        <Button variant="outline" asChild>
          <Link
            href={ensureLocalizedPathname(
              `/dashboards/admin/delivery-companies/${id}/status-mapping`,
              lang
            )}
          >
            <Settings2 className="mr-2 h-4 w-4" />
            Configure Mappings
          </Link>
        </Button>
      </div>

      {/* Statuses List */}
      <StatusesList
        companyId={company.id}
        companyName={company.name}
        statuses={company.statuses}
      />
    </Shell>
  )
}
