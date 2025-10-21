import { notFound } from "next/navigation"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { EditProductPageContent } from "./_components/edit-product-page-content"
import { getProductForEdit, getProductFormOptions } from "./_lib/queries"

interface EditProductPageProps {
  params: Promise<{ lang: string; id: string }>
}

export default async function EditProductPage({
  params,
}: EditProductPageProps) {
  const { lang, id } = await params
  const productId = parseInt(id)

  if (isNaN(productId)) {
    notFound()
  }

  const locale = resolveLocaleParam(lang)

  // Fetch product and form options in parallel
  const [dictionary, product, options] = await Promise.all([
    getDictionary(locale),
    getProductForEdit(productId),
    getProductFormOptions(),
  ])

  if (!product) {
    notFound()
  }

  return (
    <EditProductPageContent
      product={product}
      options={options}
      dictionary={dictionary.adminDashboard.products}
      locale={locale}
    />
  )
}
