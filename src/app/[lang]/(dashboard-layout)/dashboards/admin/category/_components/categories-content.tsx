import { getCategories } from "../_lib/queries"
import { CategoriesTable } from "./categories-table"

interface CategoriesContentProps {
  searchParams: Record<string, string | string[] | undefined>
}

export default async function CategoriesContent({
  searchParams,
}: CategoriesContentProps) {
  const categoriesData = await getCategories(searchParams)

  return (
    <CategoriesTable
      data={categoriesData.data}
      totalCount={categoriesData.totalCount}
      pageCount={categoriesData.pageCount}
      searchParams={searchParams}
    />
  )
}
