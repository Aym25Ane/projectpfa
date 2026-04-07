import * as React from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ReturnBatchInfo } from "./_components/return-batch-info"
import { ReturnItemsTable } from "./_components/return-items-table"
import { Shell } from "@/components/shell"
import { getReturnBatchById } from "./_lib/queries"

interface ReturnBatchDetailPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function ReturnBatchDetailPage(
  props: ReturnBatchDetailPageProps
) {
  const params = await props.params
  const batchId = parseInt(params.id)

  if (!batchId || isNaN(batchId)) {
    notFound()
  }

  const batch = await getReturnBatchById(batchId)

  return (
    <Shell className="gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="sm">
            <Link href={`/${params.lang}/dashboards/admin/returns`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Returns
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Return Batch #{batch.id}</h1>
            <p className="text-muted-foreground">
              View return batch details and items
            </p>
          </div>
        </div>
      </div>

      <ReturnBatchInfo batch={batch} />
      <ReturnItemsTable batch={batch} />
    </Shell>
  )
}

export async function generateMetadata(props: ReturnBatchDetailPageProps) {
  const params = await props.params
  const batchId = parseInt(params.id)

  if (!batchId || isNaN(batchId)) {
    return {
      title: "Return Batch Not Found",
    }
  }

  try {
    const batch = await getReturnBatchById(batchId)
    return {
      title: `Return Batch #${batch.id}`,
      description: `Return batch processed by ${batch.admin.firstName} ${batch.admin.lastName}`,
    }
  } catch {
    return {
      title: "Return Batch Not Found",
    }
  }
}
