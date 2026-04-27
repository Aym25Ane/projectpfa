import { notFound } from "next/navigation"

import { EditBannerForm } from "./_components/edit-banner-form"
import { getBannerById } from "../../_lib/queries"

interface EditBannerPageProps {
  params: Promise<{ lang: string; id: string }>
}

export default async function EditBannerPage({ params }: EditBannerPageProps) {
  const { id } = await params

  const banner = await getBannerById(id)

  if (!banner) {
    notFound()
  }

  return <EditBannerForm banner={banner} />
}
