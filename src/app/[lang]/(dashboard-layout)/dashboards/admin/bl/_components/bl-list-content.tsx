import * as React from "react"

import { getBLList } from "../_lib/queries"
import { BLListTable } from "./bl-list-table"

interface BLListContentProps {
  searchParams: {
    page?: string
    perPage?: string
    search?: string
    dateFrom?: string
    dateTo?: string
  }
}

export async function BLListContent({ searchParams }: BLListContentProps) {
  const page = Number(searchParams.page) || 1
  const pageSize = Number(searchParams.perPage) || 20
  const search = searchParams.search
  const dateFrom = searchParams.dateFrom
    ? new Date(searchParams.dateFrom)
    : undefined
  const dateTo = searchParams.dateTo ? new Date(searchParams.dateTo) : undefined

  const { data, total, totalPages } = await getBLList({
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
