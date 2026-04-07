"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { CreatePOSSaleData, POSSaleWithDetails } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

// Scan barcode and return product information
export async function scanBarcode(barcode: string) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Find the barcode in the system - search for any barcode, then check if we have stock
    const barcodeRecord = await db.barcode.findFirst({
      where: {
        barcodeValue: barcode,
        isActive: true,
      },
      include: {
        productVariantAssignment: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true,
              },
            },
            warehouseStocks: {
              where: {
                warehouseId: userWarehouse.managedWarehouse.id,
                quantity: {
                  gt: 0,
                },
              },
            },
          },
        },
      },
    })

    if (!barcodeRecord) {
      return {
        success: false,
        error: "Barcode not found in system",
      }
    }

    const { productVariantAssignment } = barcodeRecord
    const warehouseStock = productVariantAssignment.warehouseStocks[0]

    if (!warehouseStock || warehouseStock.quantity <= 0) {
      return {
        success: false,
        error: "Product not available in this warehouse or out of stock",
      }
    }

    // Check if product has available stock
    const availableQuantity =
      warehouseStock.quantity - warehouseStock.reservedQuantity
    if (availableQuantity <= 0) {
      return {
        success: false,
        error: "Product is out of stock",
      }
    }

    // Get prices - same as manual selection:
    // customerPrice = posPrice (used when priceMode is "customer")
    // bulkPrice = sellingPrice (used when priceMode is "bulk")
    const product = productVariantAssignment.product
    const customerPrice = product.posPrice
    const bulkPrice = product.sellingPrice

    return {
      success: true,
      data: {
        productId: product.id,
        productVariantAssignmentId: productVariantAssignment.id,
        productName: product.name,
        variantName: productVariantAssignment.productVariant.name,
        sku: productVariantAssignment.productVariant.sku,
        customerPrice,
        bulkPrice,
        availableQuantity,
        warehouseStockId: warehouseStock.id,
        imageUrl: product.images[0] || undefined,
      },
    }
  } catch (error) {
    console.error("Error scanning barcode:", error)
    return {
      success: false,
      error: "Failed to process barcode scan",
    }
  }
}

// Create a new POS sale
export async function createPOSSale(saleData: CreatePOSSaleData) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Validate that sale has items
    if (!saleData.items || saleData.items.length === 0) {
      return {
        success: false,
        error: "Cannot create an empty sale. Please add at least one item.",
      }
    }

    // Validate all items have positive quantities
    for (const item of saleData.items) {
      if (!item.quantity || item.quantity <= 0) {
        return {
          success: false,
          error: `Invalid quantity for item: ${item.productName}`,
        }
      }
      if (!item.unitPrice || item.unitPrice <= 0) {
        return {
          success: false,
          error: `Invalid price for item: ${item.productName}`,
        }
      }
    }

    // Generate unique sale number
    const saleNumber = `POS-${userWarehouse.managedWarehouse.id}-${Date.now()}`

    const result = await db.$transaction(async (tx) => {
      const cartHold = saleData.cartHoldId
        ? await tx.pOSCartHold.findUnique({
            where: { id: saleData.cartHoldId },
            include: { items: true },
          })
        : null

      if (saleData.cartHoldId) {
        if (
          !cartHold ||
          cartHold.warehouseId !== userWarehouse.managedWarehouse!.id
        ) {
          throw new Error(
            "The waiting cart you selected is no longer available"
          )
        }

        if (cartHold.status !== "ACTIVE") {
          throw new Error("This cart hold has already been closed")
        }
      }

      // Handle customer if provided
      let customerId: number | null = null
      let customerName: string | null = null
      let customerPhone: string | null = null

      // Check if this is a walk-in customer (phone starts with 000 or is the default walk-in pattern)
      const isWalkInCustomer =
        saleData.customer?.phone?.startsWith("000") ||
        saleData.customer?.name === "Walk-in Customer"

      if (saleData.customer) {
        if (saleData.customer.id && !isWalkInCustomer) {
          // Only use customer ID for registered customers, not walk-ins
          customerId = saleData.customer.id
        } else if (saleData.customer.phone && !isWalkInCustomer) {
          // Only look up/create customer for non-walk-in
          // Try to find existing customer by phone
          let customer = await tx.customer.findUnique({
            where: { phone: saleData.customer.phone },
          })

          if (!customer) {
            // Create new customer
            customer = await tx.customer.create({
              data: {
                phone: saleData.customer.phone,
                name: saleData.customer.name,
              },
            })
          }
          customerId = customer.id
        }
      }

      // For walk-in without registration (store name/phone but no customer ID)
      if (!customerId && saleData.customer) {
        customerName = saleData.customer.name || null
        customerPhone = saleData.customer.phone || null
      }

      // Calculate totals
      const subtotal = saleData.items.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      )
      const discountAmount = saleData.discountAmount || 0
      const loyaltyPointsUsed = saleData.loyaltyPointsToUse || 0
      const loyaltyDiscount = loyaltyPointsUsed // 1 point = 1 MAD
      const totalAmount = subtotal - discountAmount - loyaltyDiscount

      // Calculate loyalty points earned (1 point per 10 MAD spent)
      const loyaltyPointsEarned = customerId ? Math.floor(totalAmount / 10) : 0

      // For LOAN payment, paidAt is null until paid
      const isLoan = saleData.paymentMethod === "LOAN"
      const paidAt = isLoan ? null : new Date()

      // Create the POS sale
      const sale = await tx.pOSSale.create({
        data: {
          saleNumber,
          warehouseId: userWarehouse.managedWarehouse!.id,
          cashierId: session.user.id,
          customerId,
          customerName,
          customerPhone,
          subtotal,
          discountAmount,
          discountReason: saleData.discountReason,
          totalAmount,
          paymentMethod: saleData.paymentMethod,
          paidAt,
          loyaltyPointsEarned,
          loyaltyPointsUsed,
          loyaltyDiscount,
          status: "COMPLETED",
          notes: saleData.notes,
          cartHoldId: cartHold?.id,
        },
      })

      // Create sale items and update stock
      for (const item of saleData.items) {
        // Create sale item
        await tx.pOSSaleItem.create({
          data: {
            saleId: sale.id,
            productId: item.productId,
            productVariantAssignmentId: item.productVariantAssignmentId,
            warehouseStockId: item.warehouseStockId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.unitPrice * item.quantity,
          },
        })

        // CRITICAL: Check stock availability inside transaction before decrementing
        const currentStock = await tx.warehouseStock.findUnique({
          where: { id: item.warehouseStockId },
          select: { quantity: true, reservedQuantity: true },
        })

        if (!currentStock) {
          throw new Error(`Stock record not found for ${item.productName}`)
        }

        const availableStock =
          currentStock.quantity - currentStock.reservedQuantity
        if (availableStock < item.quantity) {
          throw new Error(
            `Insufficient stock for ${item.productName}. Available: ${availableStock}, Requested: ${item.quantity}`
          )
        }

        // Update warehouse stock (safe — we verified availability above)
        await tx.warehouseStock.update({
          where: { id: item.warehouseStockId },
          data: {
            quantity: {
              decrement: item.quantity,
            },
          },
        })

        // Create stock movement record
        await tx.stockMovement.create({
          data: {
            type: "POS_SALE",
            productVariantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
            fromLocation: "WAREHOUSE",
            fromWarehouseId: userWarehouse.managedWarehouse!.id,
            toLocation: "WAREHOUSE", // Stock goes out from warehouse
            posSaleId: sale.id,
            userId: session.user.id,
            notes: `POS sale: ${saleNumber}`,
          },
        })
      }

      // Handle loyalty points redemption and earning (only for registered customers)
      if (customerId) {
        // Find or create loyalty card
        let loyaltyCard = await tx.loyaltyCard.findUnique({
          where: { customerId },
        })

        if (!loyaltyCard) {
          loyaltyCard = await tx.loyaltyCard.create({
            data: {
              customerId,
              cardNumber: `LC-${customerId}-${Date.now()}`,
              currentBalance: 0,
              totalEarned: 0,
              totalRedeemed: 0,
              isActive: true,
            },
          })
        }

        // Deduct redeemed points
        if (
          loyaltyPointsUsed > 0 &&
          loyaltyCard.currentBalance >= loyaltyPointsUsed
        ) {
          await tx.loyaltyCard.update({
            where: { id: loyaltyCard.id },
            data: {
              currentBalance: { decrement: loyaltyPointsUsed },
              totalRedeemed: { increment: loyaltyPointsUsed },
            },
          })

          await tx.loyaltyTransaction.create({
            data: {
              cardId: loyaltyCard.id,
              type: "REDEEM",
              points: -loyaltyPointsUsed,
              description: `Redeemed for sale ${saleNumber}`,
              saleId: sale.id,
            },
          })
        }

        // Add earned points
        if (loyaltyPointsEarned > 0) {
          await tx.loyaltyCard.update({
            where: { id: loyaltyCard.id },
            data: {
              currentBalance: { increment: loyaltyPointsEarned },
              totalEarned: { increment: loyaltyPointsEarned },
            },
          })

          await tx.loyaltyTransaction.create({
            data: {
              cardId: loyaltyCard.id,
              type: "EARN",
              points: loyaltyPointsEarned,
              description: `Earned from sale ${saleNumber}`,
              saleId: sale.id,
            },
          })
        }
      }

      if (cartHold) {
        const reductions = new Map<number, number>()
        for (const item of cartHold.items) {
          reductions.set(
            item.warehouseStockId,
            (reductions.get(item.warehouseStockId) ?? 0) + item.quantity
          )
        }

        if (reductions.size) {
          const stocks = await tx.warehouseStock.findMany({
            where: { id: { in: Array.from(reductions.keys()) } },
            select: { id: true, reservedQuantity: true },
          })

          const stockMap = new Map(
            stocks.map((stock) => [stock.id, stock.reservedQuantity])
          )

          for (const [stockId, quantity] of reductions) {
            const reserved = stockMap.get(stockId) ?? 0

            if (reserved < quantity) {
              throw new Error("Reserved stock mismatch while converting hold")
            }

            await tx.warehouseStock.update({
              where: { id: stockId },
              data: {
                reservedQuantity: {
                  decrement: quantity,
                },
              },
            })
          }
        }

        await tx.pOSCartHold.update({
          where: { id: cartHold.id },
          data: {
            status: "CONVERTED",
            convertedAt: new Date(),
          },
        })
      }

      return sale
    })

    // Fetch the complete sale with all relations for the receipt
    const completeSale = (await db.pOSSale.findUnique({
      where: { id: result.id },
      include: {
        items: {
          include: {
            product: true,
            productVariantAssignment: {
              include: {
                productVariant: {
                  include: {
                    color: true,
                    size: true,
                    customType: true,
                  },
                },
              },
            },
          },
        },
        customer: true,
        warehouse: true,
        cashier: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })) as POSSaleWithDetails

    if (!completeSale) {
      throw new Error("Failed to retrieve created sale")
    }

    // Revalidate relevant cache tags
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${userWarehouse.managedWarehouse!.id}`)
    revalidateTag("pos-sales")
    revalidateTag("pos-cart-holds")

    return {
      success: true,
      data: completeSale,
    }
  } catch (error) {
    console.error("Error creating POS sale:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create sale",
    }
  }
}

// Search for customer by phone number
export async function searchCustomer(phone: string) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    if (!phone?.trim()) {
      return {
        success: false,
        error: "Phone number is required",
      }
    }

    // Search for customer by phone number
    const customer = await db.customer.findFirst({
      where: {
        phone: {
          equals: phone.trim(),
          mode: "insensitive",
        },
      },
      include: {
        _count: {
          select: {
            orders: true,
          },
        },
        loyaltyCard: {
          select: {
            id: true,
            cardNumber: true,
            currentBalance: true,
            isActive: true,
          },
        },
      },
    })

    if (!customer) {
      return {
        success: true,
        data: null,
        message: "Customer not found",
      }
    }

    return {
      success: true,
      data: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        orderCount: customer._count.orders,
        createdAt: customer.createdAt,
        loyaltyCard: customer.loyaltyCard,
        isBlacklisted: customer.isBlacklisted,
      },
    }
  } catch (error) {
    console.error("Customer search error:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to search customer",
    }
  }
}

// Create new customer
export async function createCustomer(customerData: {
  phone: string
  name?: string
}) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    if (!customerData.phone?.trim()) {
      return {
        success: false,
        error: "Phone number is required",
      }
    }

    // Check if customer already exists
    const existingCustomer = await db.customer.findFirst({
      where: {
        phone: customerData.phone.trim(),
      },
    })

    if (existingCustomer) {
      return {
        success: false,
        error: "Customer with this phone number already exists",
      }
    }

    // Create new customer
    const newCustomer = await db.customer.create({
      data: {
        phone: customerData.phone.trim(),
        name: customerData.name?.trim() || null,
      },
      include: {
        _count: {
          select: {
            orders: true,
          },
        },
      },
    })

    return {
      success: true,
      data: {
        id: newCustomer.id,
        name: newCustomer.name,
        phone: newCustomer.phone,
        orderCount: newCustomer._count.orders,
        createdAt: newCustomer.createdAt,
      },
    }
  } catch (error) {
    console.error("Customer creation error:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to create customer",
    }
  }
}

// Return (refund) a POS sale - changes status and restores stock
export async function returnPOSSale(saleId: string, reason?: string) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Get the sale with items and customer loyalty card
    const sale = await db.pOSSale.findUnique({
      where: { id: saleId },
      include: {
        items: true,
        customer: {
          include: {
            loyaltyCard: true,
          },
        },
      },
    })

    if (!sale) {
      return {
        success: false,
        error: "Sale not found",
      }
    }

    if (sale.warehouseId !== userWarehouse.managedWarehouse.id) {
      return {
        success: false,
        error: "You can only return sales from your warehouse",
      }
    }

    if (sale.status === "RETURNED") {
      return {
        success: false,
        error: "Sale has already been returned",
      }
    }

    await db.$transaction(async (tx) => {
      // Update sale status
      await tx.pOSSale.update({
        where: { id: saleId },
        data: {
          status: "RETURNED",
          returnedAt: new Date(),
          returnedById: session.user.id,
          returnReason: reason,
          notes: sale.notes
            ? `${sale.notes}\n[RETURNED]: ${reason || "No reason provided"}`
            : `[RETURNED]: ${reason || "No reason provided"}`,
        },
      })

      // Restore stock for each item
      for (const item of sale.items) {
        await tx.warehouseStock.update({
          where: { id: item.warehouseStockId },
          data: {
            quantity: {
              increment: item.quantity,
            },
          },
        })

        // Create return stock movement
        await tx.stockMovement.create({
          data: {
            type: "POS_RETURN",
            productVariantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
            fromLocation: "WAREHOUSE", // Returned from customer
            toLocation: "WAREHOUSE",
            toWarehouseId: sale.warehouseId,
            posSaleId: sale.id,
            userId: session.user.id,
            notes: `Return for sale ${sale.saleNumber}: ${reason || "No reason"}`,
          },
        })
      }

      // Reverse loyalty points if customer had loyalty card
      if (sale.customer?.loyaltyCard) {
        const loyaltyCard = sale.customer.loyaltyCard

        // Deduct earned points
        if (sale.loyaltyPointsEarned > 0) {
          await tx.loyaltyCard.update({
            where: { id: loyaltyCard.id },
            data: {
              currentBalance: { decrement: sale.loyaltyPointsEarned },
              totalEarned: { decrement: sale.loyaltyPointsEarned },
            },
          })

          await tx.loyaltyTransaction.create({
            data: {
              cardId: loyaltyCard.id,
              type: "RETURN_DEDUCT",
              points: -sale.loyaltyPointsEarned,
              description: `Points deducted due to return of sale ${sale.saleNumber}`,
              saleId: sale.id,
            },
          })
        }

        // Restore redeemed points
        if (sale.loyaltyPointsUsed > 0) {
          await tx.loyaltyCard.update({
            where: { id: loyaltyCard.id },
            data: {
              currentBalance: { increment: sale.loyaltyPointsUsed },
              totalRedeemed: { decrement: sale.loyaltyPointsUsed },
            },
          })

          await tx.loyaltyTransaction.create({
            data: {
              cardId: loyaltyCard.id,
              type: "MANUAL_ADJUST",
              points: sale.loyaltyPointsUsed,
              description: `Points restored due to return of sale ${sale.saleNumber}`,
              saleId: sale.id,
            },
          })
        }
      }
    })

    // Revalidate cache
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${userWarehouse.managedWarehouse.id}`)
    revalidateTag("pos-sales")

    return {
      success: true,
      message: "Sale returned successfully",
    }
  } catch (error) {
    console.error("Error returning POS sale:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to return sale",
    }
  }
}

// Get customer's loyalty card with balance and recent transactions
export async function getCustomerLoyaltyCard(customerId: number) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    const loyaltyCard = await db.loyaltyCard.findUnique({
      where: { customerId },
      include: {
        customer: true,
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 10, // Last 10 transactions
        },
      },
    })

    if (!loyaltyCard) {
      return {
        success: true,
        data: null,
        message: "Customer does not have a loyalty card",
      }
    }

    return {
      success: true,
      data: loyaltyCard,
    }
  } catch (error) {
    console.error("Error fetching loyalty card:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to fetch loyalty card",
    }
  }
}

// Toggle loyalty card active status
export async function toggleLoyaltyCardStatus(loyaltyCardId: string) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    const loyaltyCard = await db.loyaltyCard.findUnique({
      where: { id: loyaltyCardId },
    })

    if (!loyaltyCard) {
      return {
        success: false,
        error: "Loyalty card not found",
      }
    }

    const updatedCard = await db.loyaltyCard.update({
      where: { id: loyaltyCardId },
      data: {
        isActive: !loyaltyCard.isActive,
      },
    })

    return {
      success: true,
      data: updatedCard,
      message: `Loyalty card ${updatedCard.isActive ? "activated" : "deactivated"}`,
    }
  } catch (error) {
    console.error("Error toggling loyalty card status:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update loyalty card",
    }
  }
}

// Mark loan as paid
export async function markLoanAsPaid(saleId: string) {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    const sale = await db.pOSSale.findUnique({
      where: { id: saleId },
    })

    if (!sale) {
      return {
        success: false,
        error: "Sale not found",
      }
    }

    if (sale.warehouseId !== userWarehouse.managedWarehouse.id) {
      return {
        success: false,
        error: "You can only manage loans from your warehouse",
      }
    }

    // Check if it's a LOAN payment method
    if (sale.paymentMethod !== "LOAN") {
      return {
        success: false,
        error: "This sale is not a loan",
      }
    }

    // Check if already paid
    if (sale.paidAt) {
      return {
        success: false,
        error: "Loan has already been paid",
      }
    }

    const updatedSale = await db.pOSSale.update({
      where: { id: saleId },
      data: {
        paidAt: new Date(),
      },
    })

    revalidateTag("pos-sales")

    return {
      success: true,
      data: updatedSale,
      message: "Loan marked as paid",
    }
  } catch (error) {
    console.error("Error marking loan as paid:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to mark loan as paid",
    }
  }
}

// Get outstanding loans for a warehouse
export async function getOutstandingLoans() {
  await requirePermission("pos:access")

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return {
        success: false,
        error: "Not authenticated",
      }
    }

    const isManager = await hasPermission(
      session.user.id,
      "dashboard:warehouse:access"
    )
    if (!isManager) {
      return {
        success: false,
        error: "Insufficient permissions",
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true },
    })

    if (!userWarehouse?.managedWarehouse) {
      return {
        success: false,
        error: "You are not assigned to manage any warehouse",
      }
    }

    // Outstanding loans = LOAN payment method with paidAt = null and not returned
    const loans = await db.pOSSale.findMany({
      where: {
        warehouseId: userWarehouse.managedWarehouse.id,
        paymentMethod: "LOAN",
        paidAt: null,
        status: "COMPLETED", // Not returned
      },
      include: {
        customer: true,
        items: true,
      },
      orderBy: {
        createdAt: "asc", // Show oldest loans first
      },
    })

    const totalOutstanding = loans.reduce(
      (sum, loan) => sum + loan.totalAmount,
      0
    )

    return {
      success: true,
      data: {
        loans,
        totalOutstanding,
        count: loans.length,
      },
    }
  } catch (error) {
    console.error("Error fetching outstanding loans:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch loans",
    }
  }
}
