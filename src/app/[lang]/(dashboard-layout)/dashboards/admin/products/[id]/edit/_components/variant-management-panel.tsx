"use client"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { ProductFormOptions } from "../types"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { InlineVariantCreator } from "../../../new/_components/inline-variant-creator-improved"

interface VariantManagementPanelProps {
  options: ProductFormOptions
  dictionary: AdminDashboardDictionary["products"]
  locale: LocaleType
}

export function VariantManagementPanel({
  options,
  dictionary,
  locale,
}: VariantManagementPanelProps) {
  const handleVariantCreated = (variant: any) => {
    console.log("Variant created:", variant)
    // The form will handle refresh through its own mechanisms
  }

  const variantCreatorDict = dictionary.create.variantCreator

  // Create variant options structure (temporary until we have proper data)
  const variantOptions = {
    colors: options.colors || [],
    sizes: options.sizes || [],
    customTypes: options.customTypes || [],
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{variantCreatorDict.title}</CardTitle>
        <CardDescription>{variantCreatorDict.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <InlineVariantCreator
          variantOptions={variantOptions}
          onVariantCreated={handleVariantCreated}
          embedded={true}
          dictionary={variantCreatorDict}
          locale={locale}
        />
      </CardContent>
    </Card>
  )
}
