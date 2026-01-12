import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Webhook } from "lucide-react"

import { db } from "@/lib/prisma"

import { Button } from "@/components/ui/button"
import { WebhookLogsContent } from "./_components/webhook-logs-content"
import { getWebhookLogs, getWebhookStats } from "./_lib/queries"

interface WebhookLogsPageProps {
  params: Promise<{
    lang: string
    id: string
  }>
  searchParams: Promise<{
    page?: string
    processed?: string
    search?: string
  }>
}

export default async function WebhookLogsPage({
  params,
  searchParams,
}: WebhookLogsPageProps) {
  const resolvedParams = await params
  const resolvedSearchParams = await searchParams
  const companyId = parseInt(resolvedParams.id)

  if (isNaN(companyId)) {
    notFound()
  }

  // Fetch company details
  const company = await db.deliveryCompany.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      code: true,
      name: true,
      webhookSecret: true,
      webhookEndpoint: true,
    },
  })

  if (!company) {
    notFound()
  }

  // Parse search params
  const page = resolvedSearchParams.page
    ? parseInt(resolvedSearchParams.page)
    : 1
  const processed =
    resolvedSearchParams.processed === "true"
      ? true
      : resolvedSearchParams.processed === "false"
        ? false
        : undefined
  const search = resolvedSearchParams.search

  // Fetch logs and stats
  const [logsData, stats] = await Promise.all([
    getWebhookLogs({
      companyId,
      page,
      processed,
      search,
      pageSize: 20,
    }),
    getWebhookStats(companyId),
  ])

  return (
    <div className="flex flex-col gap-6 p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link
              href={`/${resolvedParams.lang}/dashboards/admin/delivery-companies/${companyId}`}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <Webhook className="h-5 w-5 text-muted-foreground" />
              <h1 className="text-2xl font-bold tracking-tight">
                Webhook Logs
              </h1>
            </div>
            <p className="text-muted-foreground">{company.name}</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <WebhookLogsContent
        companyId={companyId}
        companyCode={company.code}
        companyName={company.name}
        initialLogs={logsData.logs}
        initialStats={stats}
        pagination={logsData.pagination}
      />
    </div>
  )
}
