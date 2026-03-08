"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  Globe,
  Key,
  MapPin,
  Server,
  Settings2,
  TrendingDown,
  TrendingUp,
  Warehouse,
  Webhook,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type { DeliveryCompanyWithRelations } from "../../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { SyncCitiesButton } from "./sync-cities-button"

interface CompanyHeaderProps {
  company: DeliveryCompanyWithRelations
}

export function CompanyHeader({ company }: CompanyHeaderProps) {
  const params = useParams()
  const locale = params.lang as LocaleType

  return (
    <div className="space-y-4">
      {/* Back button and title */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link
            href={ensureLocalizedPathname(
              "/dashboards/admin/delivery-companies",
              locale
            )}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Companies
          </Link>
        </Button>
      </div>

      {/* Company Info Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary/10">
                <Building2 className="h-7 w-7 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-2xl">{company.name}</CardTitle>
                  <Badge variant={company.isActive ? "default" : "secondary"}>
                    {company.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  Code:{" "}
                  <span className="font-mono font-semibold">
                    {company.code}
                  </span>
                  {company.description && (
                    <span className="ml-2">• {company.description}</span>
                  )}
                </CardDescription>
              </div>
            </div>
            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={ensureLocalizedPathname(
                    `/dashboards/admin/delivery-companies/${company.id}/api-settings`,
                    locale
                  )}
                >
                  <Key className="mr-2 h-4 w-4" />
                  API Settings
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={ensureLocalizedPathname(
                    `/dashboards/admin/delivery-companies/${company.id}/statuses`,
                    locale
                  )}
                >
                  <Server className="mr-2 h-4 w-4" />
                  View Statuses
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={ensureLocalizedPathname(
                    `/dashboards/admin/delivery-companies/${company.id}/status-mapping`,
                    locale
                  )}
                >
                  <Settings2 className="mr-2 h-4 w-4" />
                  Status Mapping
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={ensureLocalizedPathname(
                    `/dashboards/admin/delivery-companies/${company.id}/webhook-logs`,
                    locale
                  )}
                >
                  <Webhook className="mr-2 h-4 w-4" />
                  Webhook Logs
                </Link>
              </Button>
              <SyncCitiesButton
                companyId={company.id}
                companyCode={company.code}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <Separator className="mb-4" />

          {/* Links */}
          <div className="flex flex-wrap gap-4 mb-6">
            {company.website && (
              <a
                href={company.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                <Globe className="h-4 w-4" />
                {new URL(company.website).hostname}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {company.apiBaseUrl && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Server className="h-4 w-4" />
                API: {new URL(company.apiBaseUrl).hostname}
              </div>
            )}
          </div>

          {/* Stats Grid */}
          <div className="grid gap-4 md:grid-cols-4">
            <StatsCard
              title="Total Cities"
              value={company._count.deliveryFees}
              icon={MapPin}
              description="Cities available for delivery"
            />
            <StatsCard
              title="Warehouses"
              value={company._count.warehouses}
              icon={Warehouse}
              description="Warehouses using this company"
            />
            <StatsCard
              title="Avg Delivery Fee"
              value={`${company._count.deliveryFees > 0 ? "~40" : "0"} DH`}
              icon={TrendingUp}
              description="Average delivery fee"
              valueClassName="text-green-600"
            />
            <StatsCard
              title="Avg Return Fee"
              value={`${company._count.deliveryFees > 0 ? "~20" : "0"} DH`}
              icon={TrendingDown}
              description="Average return fee"
              valueClassName="text-orange-600"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

interface StatsCardProps {
  title: string
  value: number | string
  icon: React.ComponentType<{ className?: string }>
  description?: string
  valueClassName?: string
}

function StatsCard({
  title,
  value,
  icon: Icon,
  description,
  valueClassName,
}: StatsCardProps) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">
          {title}
        </span>
      </div>
      <div className={`mt-2 text-2xl font-bold ${valueClassName || ""}`}>
        {value}
      </div>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  )
}
