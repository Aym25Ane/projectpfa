"use server"

import { revalidatePath } from "next/cache"

import type {
  CreateDeliveryCompanyInput,
  DeleteDeliveryCompanyInput,
  UpdateDeliveryCompanyInput,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  createDeliveryCompanySchema,
  deleteDeliveryCompanySchema,
  updateDeliveryCompanySchema,
} from "./validations"

// Response type for actions
type ActionResponse<T = any> = {
  success: boolean
  data?: T
  error?: string
}

type DeliveryCompanyDeletionDependencies = {
  warehouses: number
  cityMappings: number
  deliveryFees: number
  statuses: number
  deliveryOrders: number
  webhookLogs: number
}

type DeliveryCompanyDeletionImpact = {
  id: number
  name: string
  code: string
  isActive: boolean
  isInternal: boolean
  dependencies: DeliveryCompanyDeletionDependencies
  blockingReasons: string[]
  canHardDelete: boolean
}

function buildDeletionBlockingReasons(
  impact: DeliveryCompanyDeletionImpact
): string[] {
  const reasons: string[] = []

  if (impact.dependencies.warehouses > 0) {
    reasons.push(`${impact.dependencies.warehouses} warehouse link(s)`)
  }
  if (impact.dependencies.cityMappings > 0) {
    reasons.push(`${impact.dependencies.cityMappings} city mapping(s)`)
  }
  if (impact.dependencies.deliveryFees > 0) {
    reasons.push(`${impact.dependencies.deliveryFees} delivery fee row(s)`)
  }
  if (impact.dependencies.statuses > 0) {
    reasons.push(`${impact.dependencies.statuses} external status row(s)`)
  }
  if (impact.dependencies.deliveryOrders > 0) {
    reasons.push(
      `${impact.dependencies.deliveryOrders} delivery order record(s)`
    )
  }
  if (impact.dependencies.webhookLogs > 0) {
    reasons.push(`${impact.dependencies.webhookLogs} webhook log(s)`)
  }

  return reasons
}

function sanitizeIds(ids: number[]) {
  return Array.from(
    new Set(
      ids.filter((id) => Number.isFinite(id) && Number.isInteger(id) && id > 0)
    )
  )
}

async function getDeliveryCompanyDeletionImpactInternal(ids: number[]) {
  const companies = await db.deliveryCompany.findMany({
    where: {
      id: {
        in: ids,
      },
    },
    select: {
      id: true,
      name: true,
      code: true,
      isActive: true,
      isInternal: true,
      _count: {
        select: {
          warehouses: true,
          cities: true,
          deliveryFees: true,
          statuses: true,
          deliveryOrders: true,
          webhookLogs: true,
        },
      },
    },
  })

  return companies.map((company) => {
    const dependencies: DeliveryCompanyDeletionDependencies = {
      warehouses: company._count.warehouses,
      cityMappings: company._count.cities,
      deliveryFees: company._count.deliveryFees,
      statuses: company._count.statuses,
      deliveryOrders: company._count.deliveryOrders,
      webhookLogs: company._count.webhookLogs,
    }

    const impact: DeliveryCompanyDeletionImpact = {
      id: company.id,
      name: company.name,
      code: company.code,
      isActive: company.isActive,
      isInternal: company.isInternal,
      dependencies,
      blockingReasons: [],
      canHardDelete: false,
    }

    const blockingReasons = buildDeletionBlockingReasons(impact)

    return {
      ...impact,
      blockingReasons,
      canHardDelete: blockingReasons.length === 0,
    }
  })
}

// Helper function to revalidate delivery company pages
function revalidateDeliveryCompanies() {
  revalidatePath("/dashboards/admin/delivery-companies")
}

// ========================= DELIVERY COMPANY ACTIONS =========================

// Create delivery company action
export async function createDeliveryCompany(
  input: CreateDeliveryCompanyInput
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const validatedInput = createDeliveryCompanySchema.parse(input)

    // Check if name already exists
    const existingName = await db.deliveryCompany.findUnique({
      where: { name: validatedInput.name },
      select: { id: true },
    })
    if (existingName) {
      return {
        success: false,
        error: "A delivery company with this name already exists",
      }
    }

    // Check if code already exists
    const existingCode = await db.deliveryCompany.findUnique({
      where: { code: validatedInput.code },
      select: { id: true },
    })
    if (existingCode) {
      return {
        success: false,
        error: "A delivery company with this code already exists",
      }
    }

    const company = await db.deliveryCompany.create({
      data: validatedInput,
    })

    revalidateDeliveryCompanies()

    return {
      success: true,
      data: company,
    }
  } catch (error) {
    console.error("Error creating delivery company:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create delivery company",
    }
  }
}

// Update delivery company action
export async function updateDeliveryCompany(
  input: UpdateDeliveryCompanyInput
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const validatedInput = updateDeliveryCompanySchema.parse(input)

    // Check if the company exists
    const existingCompany = await db.deliveryCompany.findUnique({
      where: { id: validatedInput.id },
      select: { id: true, name: true, code: true },
    })

    if (!existingCompany) {
      return {
        success: false,
        error: "Delivery company not found",
      }
    }

    // Check if name is unique (excluding current company)
    if (validatedInput.name !== existingCompany.name) {
      const nameExists = await db.deliveryCompany.findUnique({
        where: { name: validatedInput.name },
        select: { id: true },
      })
      if (nameExists) {
        return {
          success: false,
          error: "A delivery company with this name already exists",
        }
      }
    }

    // Check if code is unique (excluding current company)
    if (validatedInput.code !== existingCompany.code) {
      const codeExists = await db.deliveryCompany.findUnique({
        where: { code: validatedInput.code },
        select: { id: true },
      })
      if (codeExists) {
        return {
          success: false,
          error: "A delivery company with this code already exists",
        }
      }
    }

    const { id, ...updateData } = validatedInput
    const company = await db.deliveryCompany.update({
      where: { id },
      data: updateData,
    })

    revalidateDeliveryCompanies()

    return {
      success: true,
      data: company,
    }
  } catch (error) {
    console.error("Error updating delivery company:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update delivery company",
    }
  }
}

// Delete delivery company action
export async function deleteDeliveryCompany(
  input: DeleteDeliveryCompanyInput
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const { id } = deleteDeliveryCompanySchema.parse(input)

    const result = await deleteDeliveryCompanies([id])
    if (!result.success) {
      return result
    }

    return {
      success: true,
      data: { id },
    }
  } catch (error) {
    console.error("Error deleting delivery company:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to delete delivery company",
    }
  }
}

// Delete multiple delivery companies action
export async function deleteDeliveryCompanies(
  ids: number[]
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const sanitizedIds = sanitizeIds(ids)
    if (sanitizedIds.length === 0) {
      return {
        success: false,
        error: "No delivery companies selected",
      }
    }

    const impact = await getDeliveryCompanyDeletionImpactInternal(sanitizedIds)

    const blocked = impact.filter((entry) => !entry.canHardDelete)
    if (blocked.length > 0) {
      const preview = blocked
        .slice(0, 3)
        .map(
          (entry) =>
            `${entry.name} (${entry.code}): ${entry.blockingReasons.join(", ")}`
        )
        .join(" | ")
      const suffix =
        blocked.length > 3 ? ` (+${blocked.length - 3} more company(s))` : ""

      return {
        success: false,
        error: `Hard delete blocked for non-empty delivery companies. Archive instead. ${preview}${suffix}`,
      }
    }

    await db.deliveryCompany.deleteMany({
      where: { id: { in: sanitizedIds } },
    })

    revalidateDeliveryCompanies()

    return {
      success: true,
      data: { count: sanitizedIds.length },
    }
  } catch (error) {
    console.error("Error deleting delivery companies:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to delete delivery companies",
    }
  }
}

export async function getDeliveryCompanyDeletionImpact(input: {
  ids: number[]
}): Promise<ActionResponse<DeliveryCompanyDeletionImpact[]>> {
  await requirePermission("delivery-companies:manage")

  try {
    const sanitizedIds = sanitizeIds(input.ids)

    if (sanitizedIds.length === 0) {
      return {
        success: true,
        data: [],
      }
    }

    const data = await getDeliveryCompanyDeletionImpactInternal(sanitizedIds)

    return {
      success: true,
      data,
    }
  } catch (error) {
    console.error("Error getting delivery company deletion impact:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to load delivery company dependency impact",
    }
  }
}

export async function archiveDeliveryCompanies(
  ids: number[]
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const sanitizedIds = sanitizeIds(ids)
    if (sanitizedIds.length === 0) {
      return {
        success: false,
        error: "No delivery companies selected",
      }
    }

    const result = await db.deliveryCompany.updateMany({
      where: {
        id: {
          in: sanitizedIds,
        },
      },
      data: {
        isActive: false,
      },
    })

    revalidateDeliveryCompanies()

    return {
      success: true,
      data: {
        count: result.count,
      },
    }
  } catch (error) {
    console.error("Error archiving delivery companies:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to archive delivery companies",
    }
  }
}

export async function archiveDeliveryCompany(
  input: DeleteDeliveryCompanyInput
): Promise<ActionResponse> {
  await requirePermission("delivery-companies:manage")

  try {
    const { id } = deleteDeliveryCompanySchema.parse(input)
    return archiveDeliveryCompanies([id])
  } catch (error) {
    console.error("Error archiving delivery company:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to archive delivery company",
    }
  }
}
