import { NextResponse } from "next/server"

import { requirePermission } from "@/lib/authorize"

export async function POST() {
  await requirePermission("orders:create")
  // ... perform order creation logic here
  return NextResponse.json({ ok: true })
}
