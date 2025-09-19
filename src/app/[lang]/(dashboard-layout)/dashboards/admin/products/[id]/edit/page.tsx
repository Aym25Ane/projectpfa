import { notFound } from "next/navigation"
import { getProductForEdit, getProductFormOptions } from "./_lib/queries";
import { EditProductPageContent } from "./_components/edit-product-page-content";

interface EditProductPageProps {
  params: Promise<{ lang: string; id: string }>
}

export default async function EditProductPage({ params }: EditProductPageProps) {
  const { id } = await params
  const productId = parseInt(id)

  if (isNaN(productId)) {
    notFound()
  }

  // Fetch product and form options in parallel
  const [product, options] = await Promise.all([
    getProductForEdit(productId),
    getProductFormOptions()
  ])

  if (!product) {
    notFound()
  }

  return <EditProductPageContent product={product} options={options} />
}
