import * as React from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { PurchaseBatchInfo } from "./_components/purchase-batch-info"
import { PurchaseItemsTable } from "./_components/purchase-items-table"
import { Shell } from "@/components/shell"
import { getPurchaseBatchById } from "./_lib/queries"

interface PurchaseBatchDetailPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function PurchaseBatchDetailPage(
  props: PurchaseBatchDetailPageProps
) {
  const params = await props.params
  const localizedHref = ensureLocalizedPathname(
    "/dashboards/admin/purchases",
    params.lang
  )
  const batchId = parseInt(params.id)

  if (!batchId || isNaN(batchId)) {
    notFound()
  }

  const batch = await getPurchaseBatchById(batchId)

  return (
    <Shell className="gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="sm">
            <Link href={localizedHref}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Purchases
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Purchase Batch #{batch.id}</h1>
            <p className="text-muted-foreground">
              View purchase batch details and items
            </p>
          </div>
        </div>
      </div>

      <PurchaseBatchInfo batch={batch} />
      <PurchaseItemsTable batch={batch} />
    </Shell>
  )
}

export async function generateMetadata(props: PurchaseBatchDetailPageProps) {
  const params = await props.params
  const batchId = parseInt(params.id)

  if (!batchId || isNaN(batchId)) {
    return {
      title: "Purchase Batch Not Found",
    }
  }

  try {
    const batch = await getPurchaseBatchById(batchId)
    return {
      title: `Purchase Batch #${batch.id}`,
      description: `Purchase batch created by ${batch.admin.firstName} ${batch.admin.lastName}`,
    }
  } catch {
    return {
      title: "Purchase Batch Not Found",
    }
  }
}
