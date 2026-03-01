import { NotFound404 } from "@/components/pages/not-found-404"

export default async function NotFound404Page({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params

  return <NotFound404 locale={lang} />
}
