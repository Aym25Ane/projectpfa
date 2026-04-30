import * as React from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Button } from "@/components/ui/button"
import { PurchaseBatchInfo } from "./_components/purchase-batch-info"
import { PurchaseItemsTable } from "./_components/purchase-items-table"
import { Shell } from "@/components/shell"
import { getPurchaseBatchById } from "./_lib/queries"
import { getPurchaseTransferWarehouses } from "../_lib/queries"

interface PurchaseBatchDetailPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function PurchaseBatchDetailPage(
  props: PurchaseBatchDetailPageProps
) {
  const params = await props.params
  const locale = resolveLocaleParam(params.lang)
  const localizedHref = ensureLocalizedPathname(
    "/dashboards/admin/purchases",
    params.lang
  )
  const batchId = parseInt(params.id)

  if (!batchId || isNaN(batchId)) {
    notFound()
  }

  const [dictionary, batch, warehouses] = await Promise.all([
    getDictionary(locale),
    getPurchaseBatchById(batchId),
    getPurchaseTransferWarehouses(),
  ])
  const detailDictionary = dictionary.adminDashboard.purchases.detail
  const listTableDictionary = dictionary.adminDashboard.purchases.list.table

  return (
    <Shell className="gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
            <Link href={localizedHref}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {detailDictionary.backToPurchases}
            </Link>
          </Button>
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {detailDictionary.title.replace("{id}", batch.id.toString())}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {detailDictionary.description}
            </p>
          </div>
        </div>
      </div>

      <PurchaseBatchInfo batch={batch} dictionary={detailDictionary.info} />
      <PurchaseItemsTable
        batch={batch}
        dictionary={detailDictionary.items}
        transferDictionary={listTableDictionary.transferDialog}
        warehouses={warehouses}
      />
    </Shell>
  )
}

export async function generateMetadata(props: PurchaseBatchDetailPageProps) {
  const params = await props.params
  const locale = resolveLocaleParam(params.lang)
  const batchId = parseInt(params.id)
  const dictionary = await getDictionary(locale)
  const detailDictionary = dictionary.adminDashboard.purchases.detail

  if (!batchId || isNaN(batchId)) {
    return {
      title: detailDictionary.metadata.notFoundTitle,
    }
  }

  try {
    const batch = await getPurchaseBatchById(batchId)
    return {
      title: detailDictionary.metadata.title.replace(
        "{id}",
        batch.id.toString()
      ),
      description: detailDictionary.metadata.description.replace(
        "{admin}",
        `${batch.admin.firstName} ${batch.admin.lastName}`
      ),
    }
  } catch {
    return {
      title: detailDictionary.metadata.notFoundTitle,
    }
  }
}
