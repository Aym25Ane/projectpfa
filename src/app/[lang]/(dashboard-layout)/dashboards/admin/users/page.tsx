import * as React from "react"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { UsersTable } from "./_components"
import {
  getUserRoleCounts,
  getUserVerificationCounts,
  getUsers,
} from "./_lib/queries"
import { getUsersSchema } from "./_lib/validations"

type SearchParams = Record<string, string | string[] | undefined>

interface UsersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function UsersPage(props: UsersPageProps) {
  const searchParams = await props.searchParams
  const search = getUsersSchema.parse(searchParams)

  const promises = Promise.all([
    getUsers(search),
    getUserVerificationCounts(),
    getUserRoleCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={11}
            filterCount={2}
            cellWidths={[
              "10rem",
              "16rem",
              "12rem",
              "12rem",
              "20rem",
              "10rem",
              "10rem",
              "8rem",
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <UsersTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
