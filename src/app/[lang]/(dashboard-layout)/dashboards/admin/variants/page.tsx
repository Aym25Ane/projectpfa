import * as React from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { VariantsTable } from "./_components/variants-table"
import { getVariantCategoryCounts, getVariants } from "./_lib/queries"
import { getVariantsSchema } from "./_lib/validations"

interface VariantsPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function VariantsPage(props: VariantsPageProps) {
  const { params, searchParams } = props
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const resolvedSearchParams = await searchParams
  const search = getVariantsSchema.parse(resolvedSearchParams)

  const dictionary = await getDictionary(locale)

  const promises = Promise.all([
    getVariants(search),
    getVariantCategoryCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={9}
            filterCount={2}
            cellWidths={[
              "10rem",
              "20rem",
              "12rem",
              "10rem",
              "8rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <VariantsTableWrapper
          promises={promises}
          dictionary={dictionary.adminDashboard.variants}
        />
      </React.Suspense>
    </Shell>
  )
}

interface VariantsTableWrapperProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getVariants>>,
      Awaited<ReturnType<typeof getVariantCategoryCounts>>,
    ]
  >
  dictionary: Awaited<
    ReturnType<typeof getDictionary>
  >["adminDashboard"]["variants"]
}

async function VariantsTableWrapper({
  promises,
  dictionary,
}: VariantsTableWrapperProps) {
  return <VariantsTable promises={promises} dictionary={dictionary} />
}
