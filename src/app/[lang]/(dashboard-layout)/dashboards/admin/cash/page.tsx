import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"

import {
  AdminCashManagement,
  getAllWarehousesCashData,
} from "@/components/dashboards/cash-management"
import { Shell } from "@/components/shell"

interface PageProps {
  params: Promise<{ lang: string }>
}

export default async function AdminCashManagementPage({ params }: PageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  // Get all active warehouses and dictionary in parallel
  const [dictionary, warehouses] = await Promise.all([
    getDictionary(locale),
    db.warehouse.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        city: true,
      },
      orderBy: { name: "asc" },
    }),
  ])

  // Get all warehouses cash data for the overview
  const allWarehousesData = await getAllWarehousesCashData()

  const cashDict = dictionary.warehouseDashboard.cashManagement

  return (
    <Shell>
      <AdminCashManagement
        warehouses={warehouses}
        allWarehousesData={allWarehousesData}
        dictionary={cashDict}
      />
    </Shell>
  )
}
