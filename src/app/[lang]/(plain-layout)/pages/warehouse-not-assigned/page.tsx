import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { AlertTriangle, ArrowLeft, Mail, Package } from "lucide-react"

import type { LocaleType } from "@/types"
import type { Metadata } from "next"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Warehouse Not Assigned",
  description: "No warehouse assigned to your account",
}

export default async function WarehouseNotAssignedPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = lang as LocaleType

  // Check authentication and permissions
  const session = await auth()
  const userId = session?.user?.id

  if (!userId) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  // Check if user has warehouse manager permissions
  const hasWarehouseAccess = await hasPermission(
    userId,
    "dashboard:warehouse:access"
  )
  if (!hasWarehouseAccess) {
    redirect(ensureLocalizedPathname("/pages/unauthorized-401", locale))
  }

  // Check if user actually has a warehouse assigned
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: userId },
      },
      isActive: true,
    },
  })

  // If they have a warehouse, redirect them to the warehouse dashboard
  if (warehouse) {
    redirect(ensureLocalizedPathname("/dashboards/warehouse", locale))
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 dark:from-slate-950 dark:via-blue-950 dark:to-cyan-950">
      <div className="container mx-auto px-4 py-16">
        <div className="flex min-h-[600px] items-center justify-center">
          <Card className="w-full max-w-lg shadow-lg">
            <CardHeader className="text-center pb-8">
              <div className="flex justify-center mb-6">
                <div className="rounded-full bg-orange-100 p-6 dark:bg-orange-900/20">
                  <Package className="h-16 w-16 text-orange-500" />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold">
                No Warehouse Assigned
              </CardTitle>
              <p className="text-muted-foreground mt-2">
                You have warehouse manager permissions but no warehouse is
                currently assigned to your account
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-orange-50 dark:bg-orange-900/10 rounded-lg p-4 border border-orange-200 dark:border-orange-900">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
                  <div className="space-y-1">
                    <h4 className="font-semibold text-orange-900 dark:text-orange-100">
                      Warehouse Access Required
                    </h4>
                    <p className="text-sm text-orange-800 dark:text-orange-200">
                      To access the warehouse dashboard and manage inventory,
                      you need to be assigned to an active warehouse.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold">What can you do?</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 mt-1">•</span>
                    Contact your system administrator to assign you to a
                    warehouse
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 mt-1">•</span>
                    Ensure you have the correct role and permissions
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 mt-1">•</span>
                    Wait for warehouse assignment from an admin user
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                <Button asChild variant="outline" className="flex-1">
                  <Link href={ensureLocalizedPathname("/sign-in", locale)}>
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Sign In
                  </Link>
                </Button>
                <Button asChild className="flex-1">
                  <Link href="mailto:admin@company.com">
                    <Mail className="h-4 w-4 mr-2" />
                    Contact Admin
                  </Link>
                </Button>
              </div>

              <div className="text-center pt-4 border-t">
                <p className="text-xs text-muted-foreground">
                  Need help? Contact your system administrator or IT support
                  team.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
