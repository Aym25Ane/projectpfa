import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InlineVariantCreator } from "./inline-variant-creator-improved"
import type { AdminDashboardDictionary, LocaleType } from "@/types"

interface StandaloneVariantCreatorProps {
  variantOptions: {
    colors: Array<{ id: number; name: string; hexCode?: string | null }>
    sizes: Array<{ id: number; name: string; sortOrder: number }>
    customTypes: Array<{ id: number; name: string }>
  }
  onVariantCreated: (variant: any) => void
  dictionary: AdminDashboardDictionary["products"]["create"]["variantCreator"]
  locale: LocaleType
}

export function StandaloneVariantCreator({ 
  variantOptions, 
  onVariantCreated, 
  dictionary,
  locale 
}: StandaloneVariantCreatorProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{dictionary.title}</CardTitle>
        <CardDescription>
          {dictionary.description}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <InlineVariantCreator
          variantOptions={variantOptions}
          onVariantCreated={onVariantCreated}
          embedded={true}
          dictionary={dictionary}
          locale={locale}
        />
      </CardContent>
    </Card>
  )
}
