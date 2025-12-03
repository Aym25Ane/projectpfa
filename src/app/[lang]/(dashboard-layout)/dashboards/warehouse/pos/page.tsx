import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"

import { POSOfflineWrapper } from "./_components/pos-offline-wrapper"

interface PageProps {
  params: Promise<{ lang: string }>
}

export default async function POSPage({ params }: PageProps) {
  const { lang } = await params

  // Get the current user's warehouse
  const session = await auth()

  if (!session?.user?.id) {
    redirect(`/${lang}/sign-in`)
  }

  // Get the warehouse managed by this user
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
      isActive: true,
    },
    select: {
      id: true,
    },
  })

  if (!warehouse) {
    redirect(`/${lang}/pages/warehouse-not-assigned`)
  }

  return (
    <div className="h-[calc(100vh-3.55rem)] overflow-hidden">
      <POSOfflineWrapper warehouseId={warehouse.id} />
    </div>
  )
}
