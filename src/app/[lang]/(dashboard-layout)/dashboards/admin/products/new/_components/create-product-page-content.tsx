"use client"

import ProductCreateForm from "./product-create-form"
import { StandaloneVariantCreator } from "./standalone-variant-creator"
import type { ProductFormOptions } from "../types"

interface CreateProductPageContentProps {
  options: ProductFormOptions
}

export function CreateProductPageContent({ options }: CreateProductPageContentProps) {
  const handleVariantCreated = (variant: any) => {
    // Variant created successfully - no need to do anything here since the
    // product form has its own refresh mechanism
    console.log('Variant created:', variant)
  }

  return (
    <section className="container  p-4 ">
      

      {/* Product Creation Section */}
      <div className="space-y-4">
        <ProductCreateForm options={options} />
      </div>

      {/* Variant Creation Section */}
      <div className="pt-6">
        <StandaloneVariantCreator 
          variantOptions={options.variantOptions} 
          onVariantCreated={handleVariantCreated}
        />
      </div>
    </section>
  )
}
