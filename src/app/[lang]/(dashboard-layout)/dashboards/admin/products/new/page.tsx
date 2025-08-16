import { getProductFormOptions } from "./_lib/queries"
import ProductCreateForm from "./_components/product-create-form"

export default async function CreateProductPage() {
  const options = await getProductFormOptions()

  return (
    <div className="container mx-auto py-6">
      <ProductCreateForm options={options} />
    </div>
  )
}
