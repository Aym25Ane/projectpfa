import * as React from "react"

import { UnifiedBLListTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/unified-bl-list-table"
import {
  getBLListForWarehouse,
  getInternalBLListForWarehouse,
} from "../_lib/queries"
import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

interface WarehouseUnifiedBLListContentProps {
  searchParams: Record<string, string | string[] | undefined>
  warehouseId: number
  locale: LocaleType
  dictionary: Record<string, any>
  deliveryDictionary: DictionaryType["delivery"]
}

export async function WarehouseUnifiedBLListContent({
  searchParams,
  warehouseId,
  locale,
  dictionary,
  deliveryDictionary,
}: WarehouseUnifiedBLListContentProps) {
  const page = Number(searchParams.page) || 1
  const pageSize = Number(searchParams.perPage) || 20
  const search =
    typeof searchParams.search === "string" ? searchParams.search : undefined
  const dateFrom =
    typeof searchParams.dateFrom === "string"
      ? new Date(searchParams.dateFrom)
      : undefined
  const dateTo =
    typeof searchParams.dateTo === "string"
      ? new Date(searchParams.dateTo)
      : undefined
  const type =
    typeof searchParams.type === "string"
      ? (searchParams.type as "all" | "external" | "internal")
      : "all"

  // Fetch both external and internal BLs for this warehouse
  const [externalData, internalData] = await Promise.all([
    type !== "internal"
      ? getBLListForWarehouse({
          warehouseId,
          page: 1,
          pageSize: 1000, // Get all for unified pagination
          search,
          dateFrom,
          dateTo,
        })
      : { data: [], total: 0, totalPages: 0 },
    type !== "external"
      ? getInternalBLListForWarehouse({
          warehouseId,
          page: 1,
          pageSize: 1000, // Get all for unified pagination
          search,
          dateFrom,
          dateTo,
        })
      : { data: [], total: 0, totalPages: 0 },
  ])

  // Combine and normalize data
  const allBLs = [
    // External BLs
    ...externalData.data.map((bl) => ({
      ref: bl.ref,
      type: "external" as const,
      company: bl.company?.name || (dictionary.unknown ?? "Unknown"),
      warehouse: null as string | null,
      parcelCount: bl.parcelCount,
      totalCodAmount: bl.totalCodAmount,
      createdAt: bl.createdAt,
      pdfUrls: bl.pdfUrls,
      parcels: bl.parcels.map((p) => ({
        id: p.id,
        trackingNumber: p.trackingNumber || p.id,
        orderNumber: p.order?.orderNumber || "",
        recipientName: p.recipientName,
        recipientCity: p.recipientCity,
        codAmount: p.codAmount || 0,
        status: p.currentInternalStatus,
      })),
    })),
    // Internal BLs
    ...internalData.data.map((bl) => ({
      ref: bl.ref,
      type: "internal" as const,
      company: null as string | null,
      warehouse: bl.warehouse?.name || (dictionary.unknown ?? "Unknown"),
      parcelCount: bl.parcelCount,
      totalCodAmount: bl.totalCodAmount,
      createdAt: bl.createdAt,
      pdfUrls: bl.pdfUrls,
      parcels: bl.parcels.map((p) => ({
        id: p.id,
        trackingNumber: p.deliveryNumber,
        orderNumber: p.order?.orderNumber || "",
        recipientName: p.order?.customer?.name || (dictionary.unknown ?? "Unknown"),
        recipientCity: p.recipientCity,
        codAmount: p.codAmount || 0,
        status: p.status,
      })),
    })),
  ]

  // Sort by date (newest first)
  allBLs.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  // Apply pagination
  const total = allBLs.length
  const totalPages = Math.ceil(total / pageSize)
  const start = (page - 1) * pageSize
  const paginatedBLs = allBLs.slice(start, start + pageSize)

  return (
    <UnifiedBLListTable
      blList={paginatedBLs}
      total={total}
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      externalCount={externalData.total}
      internalCount={internalData.total}
      currentType={type}
      locale={locale}
      dictionary={dictionary}
      deliveryDictionary={deliveryDictionary}
    />
  )
}
