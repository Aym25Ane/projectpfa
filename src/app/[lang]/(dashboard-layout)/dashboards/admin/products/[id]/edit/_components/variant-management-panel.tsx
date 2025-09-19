"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InlineVariantCreator } from "../../../new/_components/inline-variant-creator-improved"
import type { ProductFormOptions } from "../types"

interface VariantManagementPanelProps {
  options: ProductFormOptions
}

export function VariantManagementPanel({ options }: VariantManagementPanelProps) {
  const handleVariantCreated = (variant: any) => {
    console.log("Variant created:", variant)
    // The form will handle refresh through its own mechanisms
  }

  // Create variant options structure (temporary until we have proper data)
  const variantOptions = {
    colors: options.colors || [],
    sizes: options.sizes || [],
    customTypes: options.customTypes || []
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Product Variants</CardTitle>
        <CardDescription>
          Create new product variants that can be used with this product. After creating variants, 
          refresh the variant list in the form above to select them.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <InlineVariantCreator
          variantOptions={variantOptions}
          onVariantCreated={handleVariantCreated}
          embedded={true}
        />
      </CardContent>
    </Card>
  )
}
