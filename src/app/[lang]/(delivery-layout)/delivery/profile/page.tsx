import { resolveLocaleParam } from "@/lib/locale"

import { ProfileClient } from "./_components/profile-client"

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  return <ProfileClient locale={locale} />
}
