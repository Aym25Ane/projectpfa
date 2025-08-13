import { Suspense } from "react"
import { Loader2 } from "lucide-react"
import CategoriesContent from "./_components/categories-content"

export default async function CategoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // Await the searchParams promise
  const resolvedSearchParams = await searchParams
  
  return (
    <div className="container p-4">
      <Suspense 
        fallback={
          <div className="flex h-96 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        }
      >
        <CategoriesContent searchParams={resolvedSearchParams} />
      </Suspense>
    </div>
  )
}
