import { getProductFormOptions } from "./_lib/queries"
import { CreateProductPageContent } from "./_components/create-product-page-content"

export default async function CreateProductPage() {
  const options = await getProductFormOptions()

  return <CreateProductPageContent options={options} />
}
