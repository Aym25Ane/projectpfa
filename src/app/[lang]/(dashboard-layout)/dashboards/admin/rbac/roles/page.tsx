import { listRoles } from "@/actions/rbac/roles"

import { RolesManager } from "./_components/roles-manager"

export const dynamic = "force-dynamic"

export default async function RolesPage() {
  const data = await listRoles()
  return (
    <section className="container p-4">
      <RolesManager initialData={data} />
    </section>
  )
}
