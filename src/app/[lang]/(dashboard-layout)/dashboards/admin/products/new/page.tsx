import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { CreateProductPageContent } from "./_components/create-product-page-content"
import { getProductFormOptions } from "./_lib/queries"

interface CreateProductPageProps {
  params: Promise<{ lang: string }>
}

export default async function CreateProductPage({
  params,
}: CreateProductPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const [dictionary, options] = await Promise.all([
    getDictionary(locale),
    getProductFormOptions(),
  ])

  return (
    <CreateProductPageContent
      options={options}
      dictionary={dictionary.adminDashboard.products.create}
      locale={locale}
    />
  )
}
