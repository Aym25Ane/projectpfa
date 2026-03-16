import { notFound } from "next/navigation"

import { EditContentForm } from "./_components/edit-content-form"
import { getContentById } from "../../_lib/queries"

interface EditContentPageProps {
  params: Promise<{ lang: string; id: string }>
}

export default async function EditContentPage({
  params,
}: EditContentPageProps) {
  const { id } = await params

  const content = await getContentById(id)

  if (!content) {
    notFound()
  }

  return <EditContentForm content={content} />
}
