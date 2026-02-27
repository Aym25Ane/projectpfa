"use client"

import * as React from "react"
import { updateWarehouseDeliveryCompany } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions"
import { MapPin, Truck } from "lucide-react"

import type { DeliveryCompanyOption } from "@/components/delivery-company-selector"
import { usePermissions } from "@/contexts/permission-context"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DeliveryCompanySelector } from "@/components/delivery-company-selector"

interface CurrentCompany {
  id: number
  name: string
  code: string
  logo?: string | null
  _count?: {
    deliveryFees: number
  }
}

interface DeliveryCompanySettingsProps {
  warehouseId: number
  currentCompany: CurrentCompany | null
  availableCompanies: DeliveryCompanyOption[]
}

export function DeliveryCompanySettings({
  warehouseId,
  currentCompany,
  availableCompanies,
}: DeliveryCompanySettingsProps) {
  const { hasAnyPermission } = usePermissions()
  const canManageDeliveryCompany = hasAnyPermission([
    "warehouses:manage",
    "settings:manage",
  ])

  const [isEditing, setIsEditing] = React.useState(false)
  const [company, setCompany] = React.useState<CurrentCompany | null>(
    currentCompany
  )

  const handleCompanyChange = async (companyId: number | null) => {
    if (!canManageDeliveryCompany) {
      return { error: "You do not have permission to update this setting" }
    }

    let result:
      | { data: unknown; error: string | null }
      | { data: null; error: string }

    try {
      result = await updateWarehouseDeliveryCompany({
        warehouseId,
        deliveryCompanyId: companyId,
      })
    } catch (_error) {
      return {
        error:
          "Failed to update delivery company. Please check your permissions.",
      }
    }

    if (result.error) {
      return { error: result.error }
    }

    // Update local state
    if (companyId === null) {
      setCompany(null)
    } else {
      const selectedCompany = availableCompanies.find((c) => c.id === companyId)
      if (selectedCompany) {
        setCompany(selectedCompany)
      }
    }

    setIsEditing(false)
    return { error: null }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5" />
              Delivery Company
            </CardTitle>
            <CardDescription>
              The delivery company used for shipping orders from this warehouse.
              This determines which cities are available for delivery.
            </CardDescription>
          </div>
          {!isEditing && canManageDeliveryCompany && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              Change
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <div className="space-y-4">
            <DeliveryCompanySelector
              companies={availableCompanies}
              value={company?.id ?? null}
              onSelect={handleCompanyChange}
              placeholder="Select a delivery company..."
              allowClear={true}
            />
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : company ? (
          <div className="space-y-4">
            {/* Company Info Display */}
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Truck className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{company.name}</h3>
                    <Badge variant="secondary">{company.code}</Badge>
                  </div>
                  {company._count && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                      <MapPin className="h-3 w-3" />
                      {company._count.deliveryFees} cities available
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Info about what this means */}
            <div className="rounded-lg bg-muted/50 p-4">
              <h4 className="font-medium mb-2">What does this mean?</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>
                  • Orders created from this warehouse will use {company.name}{" "}
                  delivery rates
                </li>
                <li>
                  • Only cities covered by {company.name} will be available for
                  delivery
                </li>
                <li>
                  • Delivery fees will be calculated based on {company.name}{" "}
                  pricing
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
              <Truck className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold mb-1">No Delivery Company Assigned</h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-md">
              This warehouse does not have a delivery company assigned. Without
              a delivery company, city selection for orders may be limited.
            </p>
            <Button
              onClick={() => setIsEditing(true)}
              disabled={!canManageDeliveryCompany}
            >
              Assign Delivery Company
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
