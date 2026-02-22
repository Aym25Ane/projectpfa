"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type {
  AddLoyaltyPointsSchema,
  BlacklistCustomerSchema,
  CreateLoyaltyCardSchema,
  DeleteCustomersSchema,
  ToggleLoyaltyCardSchema,
  UnblacklistCustomerSchema,
  UpdateCustomerSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

// Helper function to verify access
async function verifyAccess() {
  await requirePermission("customers:manage")

  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Not authenticated")
  }
  return session.user.id
}

// Update customer details
export async function updateCustomer(input: UpdateCustomerSchema) {
  try {
    await verifyAccess()

    const updateData: any = {}
    if (input.name !== undefined) updateData.name = input.name
    if (input.phone !== undefined) updateData.phone = input.phone

    await db.customer.update({
      where: { id: input.id },
      data: updateData,
    })

    revalidateTag("customers")

    return {
      success: "Customer updated successfully",
    }
  } catch (error) {
    console.error("Error updating customer:", error)
    return {
      error: "Failed to update customer",
    }
  }
}

// Blacklist customer
export async function blacklistCustomer(input: BlacklistCustomerSchema) {
  try {
    await verifyAccess()

    await db.customer.update({
      where: { id: input.id },
      data: {
        isBlacklisted: true,
        blacklistReason: input.reason,
      },
    })

    revalidateTag("customers")

    return {
      success: "Customer blacklisted successfully",
    }
  } catch (error) {
    console.error("Error blacklisting customer:", error)
    return {
      error: "Failed to blacklist customer",
    }
  }
}

// Unblacklist customer
export async function unblacklistCustomer(input: UnblacklistCustomerSchema) {
  try {
    await verifyAccess()

    await db.customer.update({
      where: { id: input.id },
      data: {
        isBlacklisted: false,
        blacklistReason: null,
      },
    })

    revalidateTag("customers")

    return {
      success: "Customer unblacklisted successfully",
    }
  } catch (error) {
    console.error("Error unblacklisting customer:", error)
    return {
      error: "Failed to unblacklist customer",
    }
  }
}

// Create loyalty card for customer
export async function createLoyaltyCard(input: CreateLoyaltyCardSchema) {
  try {
    await verifyAccess()

    // Check if customer already has a loyalty card
    const existingCard = await db.loyaltyCard.findUnique({
      where: { customerId: input.customerId },
    })

    if (existingCard) {
      return {
        error: "Customer already has a loyalty card",
      }
    }

    // Generate card number if not provided
    const cardNumber =
      input.cardNumber || `LC-${Date.now()}-${input.customerId}`

    await db.loyaltyCard.create({
      data: {
        customerId: input.customerId,
        cardNumber,
        currentBalance: input.initialPoints,
        totalEarned: input.initialPoints,
      },
    })

    revalidateTag("customers")

    return {
      success: "Loyalty card created successfully",
    }
  } catch (error) {
    console.error("Error creating loyalty card:", error)
    return {
      error: "Failed to create loyalty card",
    }
  }
}

// Add loyalty points to customer
export async function addLoyaltyPoints(input: AddLoyaltyPointsSchema) {
  try {
    await verifyAccess()

    // Find the customer's loyalty card
    const loyaltyCard = await db.loyaltyCard.findUnique({
      where: { customerId: input.customerId },
    })

    if (!loyaltyCard) {
      return {
        error: "Customer does not have a loyalty card",
      }
    }

    // Update balance and create transaction
    await db.$transaction([
      db.loyaltyCard.update({
        where: { id: loyaltyCard.id },
        data: {
          currentBalance: {
            increment: input.points,
          },
          totalEarned:
            input.points > 0 ? { increment: input.points } : undefined,
          totalRedeemed:
            input.points < 0
              ? { increment: Math.abs(input.points) }
              : undefined,
        },
      }),
      db.loyaltyTransaction.create({
        data: {
          cardId: loyaltyCard.id,
          type: "MANUAL_ADJUST",
          points: input.points,
          description:
            input.description ||
            `Manual adjustment: ${input.points > 0 ? "+" : ""}${input.points} points`,
        },
      }),
    ])

    revalidateTag("customers")

    return {
      success: `${Math.abs(input.points)} points ${input.points > 0 ? "added" : "deducted"} successfully`,
    }
  } catch (error) {
    console.error("Error adding loyalty points:", error)
    return {
      error: "Failed to add loyalty points",
    }
  }
}

// Toggle loyalty card active status
export async function toggleLoyaltyCard(input: ToggleLoyaltyCardSchema) {
  try {
    await verifyAccess()

    const loyaltyCard = await db.loyaltyCard.findUnique({
      where: { customerId: input.customerId },
    })

    if (!loyaltyCard) {
      return {
        error: "Customer does not have a loyalty card",
      }
    }

    await db.loyaltyCard.update({
      where: { id: loyaltyCard.id },
      data: {
        isActive: input.isActive,
      },
    })

    revalidateTag("customers")

    return {
      success: input.isActive
        ? "Loyalty card activated successfully"
        : "Loyalty card deactivated successfully",
    }
  } catch (error) {
    console.error("Error toggling loyalty card:", error)
    return {
      error: "Failed to toggle loyalty card status",
    }
  }
}

// Delete customers
export async function deleteCustomers(input: DeleteCustomersSchema) {
  try {
    await verifyAccess()

    // Check if customers have orders or POS sales
    const customersWithTransactions = await db.customer.findMany({
      where: {
        id: { in: input.ids },
        OR: [{ orders: { some: {} } }, { posSales: { some: {} } }],
      },
    })

    if (customersWithTransactions.length > 0) {
      return {
        error: `Cannot delete customers with existing orders or sales. ${customersWithTransactions.length} customer(s) have transaction history.`,
      }
    }

    // Delete loyalty cards first (due to foreign key constraint)
    await db.loyaltyCard.deleteMany({
      where: {
        customerId: { in: input.ids },
      },
    })

    // Delete customers
    await db.customer.deleteMany({
      where: {
        id: { in: input.ids },
      },
    })

    revalidateTag("customers")

    return {
      success: `Successfully deleted ${input.ids.length} customer${input.ids.length > 1 ? "s" : ""}`,
    }
  } catch (error) {
    console.error("Error deleting customers:", error)
    return {
      error: "Failed to delete customers",
    }
  }
}
