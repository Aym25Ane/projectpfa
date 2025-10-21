"use client"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { ProductFormOptions, ProductWithRelations } from "../types"

import { EditProductForm } from "./edit-product-form"
import { VariantManagementPanel } from "./variant-management-panel"

interface EditProductPageContentProps {
  product: ProductWithRelations
  options: ProductFormOptions
  dictionary: AdminDashboardDictionary["products"]
  locale: LocaleType
}

export function EditProductPageContent({
  product,
  options,
  dictionary,
  locale,
}: EditProductPageContentProps) {
  return (
    <section className="container p-4">
      {/* Product Edit Section */}
      <div className="space-y-4">
        <EditProductForm
          product={product}
          options={options}
          dictionary={dictionary}
          locale={locale}
        />
      </div>

      {/* Variant Management Section */}
      <div className="pt-6">
        <VariantManagementPanel
          options={options}
          dictionary={dictionary}
          locale={locale}
        />
      </div>
    </section>
  )
}
