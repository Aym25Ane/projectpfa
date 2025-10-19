"use client"

import ProductCreateForm from "./product-create-form"
import { StandaloneVariantCreator } from "./standalone-variant-creator"
import type { ProductFormOptions } from "../types"
import type { AdminDashboardDictionary, LocaleType } from "@/types"

interface CreateProductPageContentProps {
  options: ProductFormOptions
  dictionary: AdminDashboardDictionary["products"]["create"]
  locale: LocaleType
}

export function CreateProductPageContent({ options, dictionary, locale }: CreateProductPageContentProps) {
  const handleVariantCreated = (variant: any) => {
    // Variant created successfully - no need to do anything here since the
    // product form has its own refresh mechanism
    console.log('Variant created:', variant)
  }

  return (
    <section className="container  p-4 ">
      

      {/* Product Creation Section */}
      <div className="space-y-4">
        <ProductCreateForm 
          options={options} 
          dictionary={dictionary}
          locale={locale}
        />
      </div>

      {/* Variant Creation Section */}
      <div className="pt-6">
        <StandaloneVariantCreator 
          variantOptions={options.variantOptions} 
          onVariantCreated={handleVariantCreated}
          dictionary={dictionary.variantCreator}
          locale={locale}
        />
      </div>
    </section>
  )
}
