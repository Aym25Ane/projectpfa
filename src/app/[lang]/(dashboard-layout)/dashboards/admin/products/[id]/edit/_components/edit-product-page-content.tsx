"use client"

import { useRouter } from "next/navigation"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { ProductFormOptions, ProductWithRelations } from "../types"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { EditProductForm } from "./edit-product-form"
import { VariantManagementSection } from "./variant-management-section"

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
  const router = useRouter()
  const tabsDict = dictionary.edit.tabs ?? {
    product: "Product Details",
    variants: "Variant Management",
  }

  return (
    <section className="container p-4">
      <Tabs defaultValue="product" className="space-y-6">
        <TabsList>
          <TabsTrigger value="product">{tabsDict.product}</TabsTrigger>
          <TabsTrigger value="variants">{tabsDict.variants}</TabsTrigger>
        </TabsList>

        <TabsContent value="product">
          <EditProductForm
            product={product}
            options={options}
            dictionary={dictionary}
            locale={locale}
          />
        </TabsContent>

        <TabsContent value="variants">
          <VariantManagementSection
            product={product}
            onVariantsChange={() => router.refresh()}
            dictionary={dictionary}
            locale={locale}
          />
        </TabsContent>
      </Tabs>
    </section>
  )
}
