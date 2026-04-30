import { Suspense } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { ProductVariantCreateForm } from "./_components/product-variant-create-form"
import { getVariantOptions } from "../_lib/queries"

interface CreateProductVariantPageProps {
  params: Promise<{ lang: string }>
}

export default async function CreateProductVariantPage(
  props: CreateProductVariantPageProps
) {
  const { lang } = await props.params
  const locale = resolveLocaleParam(lang)
  const [variantOptions, dictionary] = await Promise.all([
    getVariantOptions(),
    getDictionary(locale),
  ])
  const productVariantsDictionary = dictionary.adminDashboard.productVariants

  return (
    <div className="container p-4">
      <Suspense
        fallback={<div>{productVariantsDictionary.create.loading}</div>}
      >
        <ProductVariantCreateForm
          variantOptions={variantOptions}
          dictionary={productVariantsDictionary}
        />
      </Suspense>
    </div>
  )
}
