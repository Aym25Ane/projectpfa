"use client"

import { EditProductForm } from "./edit-product-form"
import { VariantManagementPanel } from "./variant-management-panel"
import type { ProductWithRelations, ProductFormOptions } from "../types"

interface EditProductPageContentProps {
  product: ProductWithRelations
  options: ProductFormOptions
}

export function EditProductPageContent({ product, options }: EditProductPageContentProps) {

  return (
    <section className="container p-4">
      {/* Product Edit Section */}
      <div className="space-y-4">
        <EditProductForm 
          product={product}
          options={options}
        />
      </div>

      {/* Variant Management Section */}
      <div className="pt-6">
        <VariantManagementPanel
          options={options}
        />
      </div>
    </section>
  )
}
