import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

import { getCategories } from "../_lib/queries"
import { CategoriesTable } from "./categories-table"

interface CategoriesContentProps {
  searchParams: Record<string, string | string[] | undefined>
  dictionary: DictionaryType["adminDashboard"]["categories"]
  locale: LocaleType
}

export default async function CategoriesContent({
  searchParams,
  dictionary,
  locale,
}: CategoriesContentProps) {
  const categoriesData = await getCategories(searchParams)

  return (
    <CategoriesTable
      data={categoriesData.data}
      totalCount={categoriesData.totalCount}
      pageCount={categoriesData.pageCount}
      searchParams={searchParams}
      dictionary={dictionary}
      locale={locale}
    />
  )
}
