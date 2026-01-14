import * as React from "react"

import { BLListTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/bl-list-table"
import { getBLListForWarehouse } from "../_lib/queries"

interface WarehouseBLListContentProps {
  searchParams: {
    page?: string
    perPage?: string
    search?: string
    dateFrom?: string
    dateTo?: string
  }
  warehouseId: number
}

export async function WarehouseBLListContent({
  searchParams,
  warehouseId,
}: WarehouseBLListContentProps) {
  const page = Number(searchParams.page) || 1
  const pageSize = Number(searchParams.perPage) || 20
  const search = searchParams.search
  const dateFrom = searchParams.dateFrom
    ? new Date(searchParams.dateFrom)
    : undefined
  const dateTo = searchParams.dateTo ? new Date(searchParams.dateTo) : undefined

  const { data, total, totalPages } = await getBLListForWarehouse({
    warehouseId,
    page,
    pageSize,
    search,
    dateFrom,
    dateTo,
  })

  return (
    <BLListTable
      blList={data}
      total={total}
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
    />
  )
}
