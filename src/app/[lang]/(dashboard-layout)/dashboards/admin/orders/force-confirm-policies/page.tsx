import * as React from "react"

import { requirePermission } from "@/lib/authorize"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { ForceConfirmPoliciesManager } from "./_components/force-confirm-policies-manager"
import { Shell } from "@/components/shell"
import {
  getForceConfirmPolicies,
  getSellersForPolicyScope,
} from "./_lib/queries"

interface ForceConfirmPoliciesPageProps {
  params: Promise<{ lang: string }>
}

export default async function ForceConfirmPoliciesPage({
  params,
}: ForceConfirmPoliciesPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  await requirePermission("orders:force-confirm:manage")

  const [dictionary, policies, sellers] = await Promise.all([
    getDictionary(locale),
    getForceConfirmPolicies(),
    getSellersForPolicyScope(),
  ])

  const forceConfirmPoliciesDictionary =
    dictionary.adminDashboard?.forceConfirmPolicies

  return (
    <Shell className="gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {forceConfirmPoliciesDictionary?.pageTitle ??
            "Force Confirm Policies"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {forceConfirmPoliciesDictionary?.pageDescription ??
            "Manage risk rules that automatically classify orders as Force Confirmed."}
        </p>
      </div>

      <ForceConfirmPoliciesManager
        initialPolicies={policies}
        sellers={sellers}
        dictionary={forceConfirmPoliciesDictionary}
      />
    </Shell>
  )
}
