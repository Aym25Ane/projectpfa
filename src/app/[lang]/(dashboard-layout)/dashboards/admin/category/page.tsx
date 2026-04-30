import { Suspense } from "react"
import { Loader2 } from "lucide-react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import CategoriesContent from "./_components/categories-content"

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ lang }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return (
    <div className="container p-4">
      <Suspense
        fallback={
          <div className="flex h-96 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        }
      >
        <CategoriesContent
          searchParams={resolvedSearchParams}
          dictionary={dictionary.adminDashboard.categories}
          locale={locale}
        />
      </Suspense>
    </div>
  )
}
