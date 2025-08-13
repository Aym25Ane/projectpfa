import { Suspense } from "react"
import { ProductVariantCreateForm } from "./_components/product-variant-create-form"
import { getVariantOptions } from "../_lib/queries"

export default async function CreateProductVariantPage() {
  const variantOptions = await getVariantOptions()

  return (
    <div className="container p-4">
    
      
        <Suspense fallback={<div>Loading...</div>}>
          <ProductVariantCreateForm variantOptions={variantOptions} />
        </Suspense>
      
    </div>
  )
}
