import { notFound } from "next/navigation"

import type { Metadata } from "next"

import { ContentDetailView } from "../_components"
import { getSellerContentById } from "../_lib/queries"

export const metadata: Metadata = {
  title: "Content",
  description: "View content details.",
}

interface SellerContentDetailPageProps {
  params: Promise<{ lang: string; id: string }>
}

export default async function SellerContentDetailPage({
  params,
}: SellerContentDetailPageProps) {
  const { id } = await params

  const content = await getSellerContentById(id)

  if (!content) {
    notFound()
  }

  return <ContentDetailView content={content} />
}
