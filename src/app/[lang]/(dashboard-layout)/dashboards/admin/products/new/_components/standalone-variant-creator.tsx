import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InlineVariantCreator } from "./inline-variant-creator-improved"

interface StandaloneVariantCreatorProps {
  variantOptions: {
    colors: Array<{ id: number; name: string; hexCode?: string | null }>
    sizes: Array<{ id: number; name: string; sortOrder: number }>
    customTypes: Array<{ id: number; name: string }>
  }
  onVariantCreated: (variant: any) => void
}

export function StandaloneVariantCreator({ variantOptions, onVariantCreated }: StandaloneVariantCreatorProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Product Variants</CardTitle>
        <CardDescription>
          Create new product variants that can be used when creating products. These variants will be available for selection in all future product creations.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <InlineVariantCreator
          variantOptions={variantOptions}
          onVariantCreated={onVariantCreated}
          embedded={true}
        />
      </CardContent>
    </Card>
  )
}
