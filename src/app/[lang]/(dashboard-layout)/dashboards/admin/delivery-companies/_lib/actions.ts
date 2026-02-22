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

    // Check if the company exists
    const existingCompany = await db.deliveryCompany.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            warehouses: true,
            deliveryFees: true,
          },
        },
      },
    })

    if (!existingCompany) {
      return {
        success: false,
        error: "Delivery company not found",
      }
    }

    // Check if company is assigned to warehouses
    if (existingCompany._count.warehouses > 0) {
      return {
        success: false,
        error: `Cannot delete: This company is assigned to ${existingCompany._count.warehouses} warehouse(s). Please unassign first.`,
      }
    }

    // Check if company has delivery fees linked
    if (existingCompany._count.deliveryFees > 0) {
      return {
        success: false,
        error: `Cannot delete: This company has ${existingCompany._count.deliveryFees} cities/fees linked. Please unlink or delete them first.`,
      }
    }

    await db.deliveryCompany.delete({
      where: { id },
    })

    revalidateDeliveryCompanies()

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
    if (ids.length === 0) {
      return {
        success: false,
        error: "No delivery companies selected",
      }
    }

    // Check each company before deleting
    for (const id of ids) {
      const company = await db.deliveryCompany.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              warehouses: true,
              deliveryFees: true,
            },
          },
        },
      })

      if (!company) continue

      if (company._count.warehouses > 0) {
        return {
          success: false,
          error: `Cannot delete ${company.name}: Assigned to ${company._count.warehouses} warehouse(s)`,
        }
      }

      if (company._count.deliveryFees > 0) {
        return {
          success: false,
          error: `Cannot delete ${company.name}: Has ${company._count.deliveryFees} cities/fees linked`,
        }
      }
    }

    await db.deliveryCompany.deleteMany({
      where: { id: { in: ids } },
    })

    revalidateDeliveryCompanies()

    return {
      success: true,
      data: { count: ids.length },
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
