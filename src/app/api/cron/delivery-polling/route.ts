/**
 * Delivery Status Polling Cron Job
 *
 * This endpoint polls delivery company APIs to fetch status updates
 * for companies that don't support webhooks.
 *
 * Schedule: Every 15 minutes
 * Endpoint: POST /api/cron/delivery-polling
 *
 * Required header: Authorization: Bearer <CRON_SECRET>
 */

import { NextResponse } from "next/server"

import type { NextRequest } from "next/server"

import { db } from "@/lib/prisma"

// Cron secret for authentication
const CRON_SECRET = process.env.CRON_SECRET

export const maxDuration = 60 // Allow up to 60 seconds for this endpoint

export async function POST(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.replace("Bearer ", "")

  if (!CRON_SECRET || token !== CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  console.info("[Delivery Polling] Starting cron job...")

  try {
    // Get all companies that support polling
    const companies = await db.deliveryCompany.findMany({
      where: {
        isActive: true,
        supportsPolling: true,
        apiBaseUrl: { not: null },
      },
      select: {
        id: true,
        code: true,
        name: true,
        apiBaseUrl: true,
        pollingIntervalMin: true,
        lastPolledAt: true,
      },
    })

    if (companies.length === 0) {
      console.info("[Delivery Polling] No companies configured for polling")
      return NextResponse.json({
        success: true,
        message: "No companies configured for polling",
      })
    }

    const results: {
      company: string
      status: "success" | "skipped" | "error"
      message?: string
      ordersUpdated?: number
    }[] = []

    for (const company of companies) {
      // Check if enough time has passed since last poll
      const intervalMs = (company.pollingIntervalMin ?? 15) * 60 * 1000
      const timeSinceLastPoll = company.lastPolledAt
        ? Date.now() - company.lastPolledAt.getTime()
        : Infinity

      if (timeSinceLastPoll < intervalMs) {
        console.info(
          `[Delivery Polling] Skipping ${company.code} - not enough time since last poll`
        )
        results.push({
          company: company.code,
          status: "skipped",
          message: "Polling interval not reached",
        })
        continue
      }

      try {
        // Get pending delivery orders for this company
        const pendingOrders = await db.deliveryOrder.findMany({
          where: {
            companyId: company.id,
            currentInternalStatus: {
              notIn: [
                "DELIVERED",
                "RETURNED",
                "REFUSED",
                "CANCELLED",
                "DAMAGED",
                "BAM_SEIZED",
                "REIMBURSED",
              ],
            },
          },
          select: {
            id: true,
            trackingNumber: true,
            externalOrderId: true,
          },
          take: 100, // Limit batch size
        })

        if (pendingOrders.length === 0) {
          console.info(
            `[Delivery Polling] No pending orders for ${company.code}`
          )
          results.push({
            company: company.code,
            status: "success",
            message: "No pending orders",
            ordersUpdated: 0,
          })

          // Update last polled timestamp
          await db.deliveryCompany.update({
            where: { id: company.id },
            data: { lastPolledAt: new Date() },
          })

          continue
        }

        // Poll for updates - this would be company-specific
        // For now, we log and skip the actual API call
        console.info(
          `[Delivery Polling] Would poll ${company.code} for ${pendingOrders.length} orders`
        )

        // TODO: Implement company-specific polling logic
        // const updates = await pollCompanyAPI(company, pendingOrders)
        // await processPolledUpdates(company.id, updates)

        // Update last polled timestamp
        await db.deliveryCompany.update({
          where: { id: company.id },
          data: { lastPolledAt: new Date() },
        })

        results.push({
          company: company.code,
          status: "success",
          message: `Checked ${pendingOrders.length} orders`,
          ordersUpdated: 0, // Would be updated when actual polling is implemented
        })
      } catch (error) {
        console.error(
          `[Delivery Polling] Error polling ${company.code}:`,
          error
        )
        results.push({
          company: company.code,
          status: "error",
          message: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    console.info("[Delivery Polling] Cron job completed", results)

    return NextResponse.json({
      success: true,
      companiesProcessed: companies.length,
      results,
    })
  } catch (error) {
    console.error("[Delivery Polling] Cron job failed:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    )
  }
}

// Health check
export async function GET() {
  return NextResponse.json({
    status: "active",
    endpoint: "/api/cron/delivery-polling",
    description: "Polls delivery company APIs for status updates",
  })
}
