import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { hasPermission } from "@/lib/rbac"

export async function enforcePagePermission(lang: string, permission: string) {
  const session = await auth()

  if (!session?.user?.id) {
    redirect(`/${lang}/sign-in`)
  }

  const allowed = await hasPermission(session.user.id, permission)
  if (!allowed) {
    redirect(`/${lang}/pages/unauthorized-401`)
  }

  return session
}
