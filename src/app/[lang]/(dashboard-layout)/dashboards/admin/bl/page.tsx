import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { BLListContent } from "./_components/bl-list-content"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

export const dynamic = "force-dynamic"

type SearchParams = Record<string, string | string[] | undefined>

interface BLListPageProps {
  searchParams: Promise<SearchParams>
}

export default async function BLListPage(props: BLListPageProps) {
  const searchParams = await props.searchParams

  return (
    <Shell className="gap-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Bon de Livraison
          </h1>
          <p className="text-muted-foreground">
            View and manage all Bon de Livraison documents
          </p>
        </div>
        <Button asChild>
          <Link href="./bl/add">
            <Plus className="mr-2 h-4 w-4" />
            Add New BL
          </Link>
        </Button>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={7}
            filterCount={2}
            cellWidths={[
              "4rem",
              "10rem",
              "8rem",
              "6rem",
              "8rem",
              "10rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <BLListContent searchParams={searchParams} />
      </React.Suspense>
    </Shell>
  )
}
