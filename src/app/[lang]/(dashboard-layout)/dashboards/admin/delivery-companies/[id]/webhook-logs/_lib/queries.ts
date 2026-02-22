/**
 * Webhook Logs Queries
 */

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export interface WebhookLogFilters {
  companyId: number
  processed?: boolean
  hasError?: boolean
  search?: string
  page?: number
  pageSize?: number
}

export async function getWebhookLogs(filters: WebhookLogFilters) {
  await requirePermission("delivery-companies:view")

  const {
    companyId,
    processed,
    hasError,
    search,
    page = 1,
    pageSize = 20,
  } = filters

  const where = {
    companyId,
    ...(processed !== undefined && { processed }),
    ...(hasError && { errorMessage: { not: null } }),
    ...(search && {
      OR: [
        { payload: { path: ["tracking_number"], string_contains: search } },
        { payload: { path: ["reference"], string_contains: search } },
        { payload: { path: ["status"], string_contains: search } },
        { errorMessage: { contains: search, mode: "insensitive" as const } },
      ],
    }),
  }

  const [logs, total] = await Promise.all([
    db.deliveryWebhookLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.deliveryWebhookLog.count({ where }),
  ])

  return {
    logs,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  }
}

export async function getWebhookStats(companyId: number) {
  await requirePermission("delivery-companies:view")

  const now = new Date()
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

  const [
    total24h,
    processed24h,
    errors24h,
    total7d,
    processed7d,
    errors7d,
    pending,
  ] = await Promise.all([
    db.deliveryWebhookLog.count({
      where: { companyId, createdAt: { gte: last24h } },
    }),
    db.deliveryWebhookLog.count({
      where: { companyId, createdAt: { gte: last24h }, processed: true },
    }),
    db.deliveryWebhookLog.count({
      where: {
        companyId,
        createdAt: { gte: last24h },
        errorMessage: { not: null },
      },
    }),
    db.deliveryWebhookLog.count({
      where: { companyId, createdAt: { gte: last7d } },
    }),
    db.deliveryWebhookLog.count({
      where: { companyId, createdAt: { gte: last7d }, processed: true },
    }),
    db.deliveryWebhookLog.count({
      where: {
        companyId,
        createdAt: { gte: last7d },
        errorMessage: { not: null },
      },
    }),
    db.deliveryWebhookLog.count({
      where: { companyId, processed: false },
    }),
  ])

  return {
    last24h: {
      total: total24h,
      processed: processed24h,
      errors: errors24h,
      successRate:
        total24h > 0 ? Math.round((processed24h / total24h) * 100) : 100,
    },
    last7d: {
      total: total7d,
      processed: processed7d,
      errors: errors7d,
      successRate:
        total7d > 0 ? Math.round((processed7d / total7d) * 100) : 100,
    },
    pending,
  }
}

export async function getWebhookLogById(logId: string) {
  await requirePermission("delivery-companies:view")

  return db.deliveryWebhookLog.findUnique({
    where: { id: logId },
    include: {
      company: {
        select: { id: true, code: true, name: true },
      },
    },
  })
}
