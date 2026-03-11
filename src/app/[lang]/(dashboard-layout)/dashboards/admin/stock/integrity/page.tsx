import { Suspense } from "react"
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react"

import type { LocaleType } from "@/types"
import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DiscrepanciesTable } from "./_components/discrepancies-table"
import { RefreshButton } from "./_components/refresh-button"
import { WarehouseSelector } from "./_components/warehouse-selector"
import { Shell } from "@/components/shell"
import { getWarehouseOptions, verifyStockIntegrity } from "./_lib/queries"

export const metadata: Metadata = {
  title: "Stock Integrity",
  description: "Verify and fix stock discrepancies across warehouses",
}

interface StockIntegrityPageProps {
  params: Promise<{ lang: LocaleType }>
  searchParams: Promise<{ warehouseId?: string }>
}

export default async function StockIntegrityPage({
  params,
  searchParams,
}: StockIntegrityPageProps) {
  const [{ lang }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ])

  // Dictionary loaded for future full i18n integration
  const _dictionary = await getDictionary(lang)
  const warehouses = await getWarehouseOptions()

  // Get selected warehouse ID from search params or default to first warehouse
  const selectedWarehouseId = resolvedSearchParams.warehouseId
    ? parseInt(resolvedSearchParams.warehouseId)
    : warehouses[0]?.id

  // Translations (inline for now, will be moved to dictionary)
  const t = {
    title:
      {
        en: "Stock Integrity Check",
        ar: "فحص سلامة المخزون",
        fr: "Vérification d'intégrité du stock",
      }[lang] || "Stock Integrity Check",
    description:
      {
        en: "Verify that warehouse stock matches expected values from transfers, sales, and returns",
        ar: "تحقق من أن مخزون المستودع يطابق القيم المتوقعة من التحويلات والمبيعات والمرتجعات",
        fr: "Vérifiez que le stock de l'entrepôt correspond aux valeurs attendues des transferts, ventes et retours",
      }[lang] ||
      "Verify that warehouse stock matches expected values from transfers, sales, and returns",
    selectWarehouse:
      {
        en: "Select Warehouse",
        ar: "اختر المستودع",
        fr: "Sélectionner l'entrepôt",
      }[lang] || "Select Warehouse",
    allWarehouses:
      {
        en: "All Warehouses",
        ar: "جميع المستودعات",
        fr: "Tous les entrepôts",
      }[lang] || "All Warehouses",
    refresh:
      {
        en: "Refresh",
        ar: "تحديث",
        fr: "Actualiser",
      }[lang] || "Refresh",
    refreshing:
      {
        en: "Refreshing...",
        ar: "جاري التحديث...",
        fr: "Actualisation...",
      }[lang] || "Refreshing...",
    summary: {
      totalChecked:
        {
          en: "Total Variants Checked",
          ar: "إجمالي المتغيرات التي تم فحصها",
          fr: "Variantes vérifiées",
        }[lang] || "Total Variants Checked",
      discrepancies:
        {
          en: "Discrepancies Found",
          ar: "التناقضات المكتشفة",
          fr: "Anomalies trouvées",
        }[lang] || "Discrepancies Found",
      lastCheck:
        {
          en: "Last Check",
          ar: "آخر فحص",
          fr: "Dernière vérification",
        }[lang] || "Last Check",
    },
    table: {
      product:
        { en: "Product", ar: "المنتج", fr: "Produit" }[lang] || "Product",
      variant:
        { en: "Variant", ar: "المتغير", fr: "Variante" }[lang] || "Variant",
      current: { en: "Current", ar: "الحالي", fr: "Actuel" }[lang] || "Current",
      expected:
        { en: "Expected", ar: "المتوقع", fr: "Attendu" }[lang] || "Expected",
      discrepancy: { en: "Diff", ar: "الفرق", fr: "Diff" }[lang] || "Diff",
      breakdown:
        { en: "Breakdown", ar: "التفصيل", fr: "Détail" }[lang] || "Breakdown",
      actions:
        { en: "Actions", ar: "الإجراءات", fr: "Actions" }[lang] || "Actions",
    },
    breakdown: {
      transferred: { en: "In", ar: "وارد", fr: "Entrée" }[lang] || "In",
      sold: { en: "Sold", ar: "مباع", fr: "Vendu" }[lang] || "Sold",
      pos: { en: "POS", ar: "نقطة بيع", fr: "PDV" }[lang] || "POS",
      returns:
        { en: "Returns", ar: "مرتجعات", fr: "Retours" }[lang] || "Returns",
    },
    actions: {
      fix: { en: "Fix", ar: "إصلاح", fr: "Corriger" }[lang] || "Fix",
      fixAll:
        { en: "Fix All", ar: "إصلاح الكل", fr: "Tout corriger" }[lang] ||
        "Fix All",
      fixing:
        { en: "Fixing...", ar: "جاري الإصلاح...", fr: "Correction..." }[lang] ||
        "Fixing...",
    },
    toast: {
      fixSuccess:
        { en: "Stock corrected", ar: "تم تصحيح المخزون", fr: "Stock corrigé" }[
          lang
        ] || "Stock corrected",
      fixError:
        {
          en: "Failed to fix",
          ar: "فشل الإصلاح",
          fr: "Échec de la correction",
        }[lang] || "Failed to fix",
      fixAllSuccess:
        {
          en: "All discrepancies fixed",
          ar: "تم إصلاح جميع التناقضات",
          fr: "Toutes les anomalies corrigées",
        }[lang] || "All discrepancies fixed",
      fixAllError:
        {
          en: "Some fixes failed",
          ar: "فشلت بعض الإصلاحات",
          fr: "Certaines corrections ont échoué",
        }[lang] || "Some fixes failed",
    },
    confirmDialog: {
      title:
        {
          en: "Confirm Fix",
          ar: "تأكيد الإصلاح",
          fr: "Confirmer la correction",
        }[lang] || "Confirm Fix",
      description:
        {
          en: "This will adjust the stock for {product} ({variant}) by {amount} units. This action cannot be undone.",
          ar: "سيتم ضبط مخزون {product} ({variant}) بمقدار {amount} وحدة. لا يمكن التراجع عن هذا الإجراء.",
          fr: "Cela ajustera le stock de {product} ({variant}) de {amount} unités. Cette action est irréversible.",
        }[lang] ||
        "This will adjust the stock for {product} ({variant}) by {amount} units. This action cannot be undone.",
      fixAllTitle:
        {
          en: "Fix All Discrepancies",
          ar: "إصلاح جميع التناقضات",
          fr: "Corriger toutes les anomalies",
        }[lang] || "Fix All Discrepancies",
      fixAllDescription:
        {
          en: "This will fix {count} discrepancies. This action cannot be undone.",
          ar: "سيتم إصلاح {count} تناقض. لا يمكن التراجع عن هذا الإجراء.",
          fr: "Cela corrigera {count} anomalies. Cette action est irréversible.",
        }[lang] ||
        "This will fix {count} discrepancies. This action cannot be undone.",
      cancel: { en: "Cancel", ar: "إلغاء", fr: "Annuler" }[lang] || "Cancel",
      confirm:
        { en: "Confirm", ar: "تأكيد", fr: "Confirmer" }[lang] || "Confirm",
    },
  }

  return (
    <Shell className="gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-8 w-8" />
            {t.title}
          </h1>
          <p className="text-muted-foreground mt-1">{t.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton
            dictionary={{ refresh: t.refresh, refreshing: t.refreshing }}
          />
        </div>
      </div>

      {/* Warehouse Selector */}
      <div className="flex items-center gap-4">
        <WarehouseSelector
          warehouses={warehouses}
          selectedWarehouseId={selectedWarehouseId}
          dictionary={{
            selectWarehouse: t.selectWarehouse,
            allWarehouses: t.allWarehouses,
          }}
        />
      </div>

      {/* Main Content */}
      {selectedWarehouseId ? (
        <Suspense fallback={<IntegrityReportSkeleton />}>
          <IntegrityReportContent
            warehouseId={selectedWarehouseId}
            dictionary={t}
          />
        </Suspense>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">{t.selectWarehouse}</p>
          </CardContent>
        </Card>
      )}
    </Shell>
  )
}

async function IntegrityReportContent({
  warehouseId,
  dictionary,
}: {
  warehouseId: number
  dictionary: any
}) {
  const report = await verifyStockIntegrity(warehouseId)

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {dictionary.summary.totalChecked}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {report.totalVariantsChecked}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {report.warehouseName}
            </p>
          </CardContent>
        </Card>

        <Card
          className={
            report.discrepanciesFound > 0
              ? "border-destructive"
              : "border-green-500"
          }
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              {report.discrepanciesFound > 0 ? (
                <AlertTriangle className="h-4 w-4 text-destructive" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              )}
              {dictionary.summary.discrepancies}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${report.discrepanciesFound > 0 ? "text-destructive" : "text-green-500"}`}
            >
              {report.discrepanciesFound}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {report.discrepanciesFound === 0
                ? "All stock is consistent"
                : "Items need attention"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {dictionary.summary.lastCheck}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {report.generatedAt.toLocaleTimeString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {report.generatedAt.toLocaleDateString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Discrepancies Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            {report.discrepanciesFound > 0
              ? `${report.discrepanciesFound} Discrepancies Found`
              : "No Discrepancies"}
          </CardTitle>
          <CardDescription>
            {report.discrepanciesFound > 0
              ? "Review and fix stock discrepancies below"
              : "All stock records match expected values"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DiscrepanciesTable
            discrepancies={report.discrepancies}
            warehouseId={warehouseId}
            dictionary={{
              table: dictionary.table,
              breakdown: dictionary.breakdown,
              actions: dictionary.actions,
              toast: dictionary.toast,
              confirmDialog: dictionary.confirmDialog,
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}

function IntegrityReportSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-24 mt-2" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
