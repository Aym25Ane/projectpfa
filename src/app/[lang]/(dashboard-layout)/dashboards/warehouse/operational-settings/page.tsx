import * as React from "react"
import { redirect } from "next/navigation"
import { getActiveDeliveryCompanies } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/queries"
import { auth } from "@/auth"
import { Building2, MapPin } from "lucide-react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DeliveryCompanySettings } from "./_components/delivery-company-settings"
import { Shell } from "@/components/shell"

interface WarehouseOperationalSettingsPageProps {
  params: Promise<{
    lang: string
  }>
}

export async function generateMetadata({
  params,
}: WarehouseOperationalSettingsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const _dictionary = await getDictionary(locale)

  return {
    title: "Warehouse Settings",
    description: "Manage your warehouse operational settings",
  }
}

export default async function WarehouseOperationalSettingsPage({
  params,
}: WarehouseOperationalSettingsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const session = await auth()

  if (!session?.user?.id) {
    redirect(`/${locale}/sign-in`)
  }

  // Check warehouse permissions
  const [hasWarehouseAccess, hasSettingsAccess] = await Promise.all([
    hasPermission(session.user.id, "dashboard:warehouse:access"),
    hasPermission(session.user.id, "settings:view"),
  ])
  if (!hasWarehouseAccess || !hasSettingsAccess) {
    redirect(`/${locale}/pages/unauthorized-401`)
  }

  // Get user's managed warehouse with delivery company
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    include: {
      deliveryCompany: {
        select: {
          id: true,
          name: true,
          code: true,
          logo: true,
          _count: {
            select: { deliveryFees: true },
          },
        },
      },
    },
  })

  if (!warehouse) {
    redirect(`/${locale}/dashboards/warehouse/no-warehouse`)
  }

  // Get available delivery companies
  const deliveryCompanies = await getActiveDeliveryCompanies()

  return (
    <Shell className="gap-6">
      {/* Page Header */}
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          Warehouse Settings
        </h1>
        <p className="text-muted-foreground">
          Manage operational settings for {warehouse.name}
        </p>
      </div>

      {/* Warehouse Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Warehouse Information
          </CardTitle>
          <CardDescription>
            Basic information about your warehouse
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">Name</p>
              <p className="font-medium">{warehouse.name}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">City</p>
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span>{warehouse.city}</span>
              </div>
            </div>
            <div className="space-y-1 md:col-span-2">
              <p className="text-sm font-medium text-muted-foreground">
                Address
              </p>
              <p>{warehouse.address}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">
                Status
              </p>
              <Badge variant={warehouse.isActive ? "default" : "secondary"}>
                {warehouse.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Delivery Company Settings */}
      <DeliveryCompanySettings
        warehouseId={warehouse.id}
        currentCompany={warehouse.deliveryCompany}
        availableCompanies={deliveryCompanies}
      />
    </Shell>
  )
}
