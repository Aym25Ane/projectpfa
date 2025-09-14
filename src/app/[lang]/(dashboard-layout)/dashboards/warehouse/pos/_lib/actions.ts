"use server"

import { auth } from "@/auth"
import { revalidateTag } from "next/cache"
import { db } from "@/lib/prisma"
import { hasRole } from "@/lib/rbac"
import type { CreatePOSOrderData, POSOrderWithDetails } from "../types"

// Scan barcode and return product information
export async function scanBarcode(barcode: string) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return { 
        success: false, 
        error: "Not authenticated" 
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasRole(session.user.id, "manager")
    if (!isManager) {
      return { 
        success: false, 
        error: "Insufficient permissions" 
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true }
    })

    if (!userWarehouse?.managedWarehouse) {
      return { 
        success: false, 
        error: "You are not assigned to manage any warehouse" 
      }
    }

    // Find the barcode in the system - search for any barcode, then check if we have stock
    const barcodeRecord = await db.barcode.findFirst({
      where: { 
        barcodeValue: barcode,
        isActive: true
      },
      include: {
        productVariantAssignment: {
          include: {
            product: {
              include: {
                category: true
              }
            },
            productVariant: {
              include: {
                color: true,
                size: true,
                customType: true
              }
            },
            warehouseStocks: {
              where: {
                warehouseId: userWarehouse.managedWarehouse.id,
                quantity: {
                  gt: 0
                }
              }
            }
          }
        }
      }
    })

    if (!barcodeRecord) {
      return { 
        success: false, 
        error: "Barcode not found in system" 
      }
    }

    const { productVariantAssignment } = barcodeRecord
    const warehouseStock = productVariantAssignment.warehouseStocks[0]

    if (!warehouseStock || warehouseStock.quantity <= 0) {
      return { 
        success: false, 
        error: "Product not available in this warehouse or out of stock" 
      }
    }

    // Check if product has available stock
    const availableQuantity = warehouseStock.quantity - warehouseStock.reservedQuantity
    if (availableQuantity <= 0) {
      return { 
        success: false, 
        error: "Product is out of stock" 
      }
    }

    // Determine price based on warehouse pricing
    const price = productVariantAssignment.product.wareHousePrice

    return { 
      success: true, 
      data: {
        productId: productVariantAssignment.product.id,
        productVariantAssignmentId: productVariantAssignment.id,
        productName: productVariantAssignment.product.name,
        variantName: productVariantAssignment.productVariant.name,
        sku: productVariantAssignment.productVariant.sku,
        price,
        availableQuantity,
        warehouseStockId: warehouseStock.id,
        imageUrl: productVariantAssignment.product.images[0] || undefined // Use first image from array
      }
    }

  } catch (error) {
    console.error("Error scanning barcode:", error)
    return { 
      success: false, 
      error: "Failed to process barcode scan" 
    }
  }
}

// Create a new POS order
export async function createPOSOrder(orderData: CreatePOSOrderData) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return { 
        success: false, 
        error: "Not authenticated" 
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasRole(session.user.id, "manager")
    if (!isManager) {
      return { 
        success: false, 
        error: "Insufficient permissions" 
      }
    }

    // Get user's managed warehouse
    const userWarehouse = await db.user.findUnique({
      where: { id: session.user.id },
      include: { managedWarehouse: true }
    })

    if (!userWarehouse?.managedWarehouse) {
      return { 
        success: false, 
        error: "You are not assigned to manage any warehouse" 
      }
    }

    // Generate unique order number
    const orderNumber = `POS-${userWarehouse.managedWarehouse.id}-${Date.now()}`

    const result = await db.$transaction(async (tx) => {
      // Create or get customer
      let customer = null
      if (orderData.customer.id) {
        customer = await tx.customer.findUnique({
          where: { id: orderData.customer.id }
        })
      } else {
        // Try to find existing customer by phone
        customer = await tx.customer.findUnique({
          where: { phone: orderData.customer.phone }
        })
        
        if (!customer) {
          // Create new customer
          customer = await tx.customer.create({
            data: {
              phone: orderData.customer.phone,
              name: orderData.customer.name
            }
          })
        }
      }

      if (!customer) {
        throw new Error("Failed to create or find customer")
      }

      // Calculate total price
      const totalPrice = orderData.items.reduce(
        (sum, item) => sum + (item.price * item.quantity), 
        0
      )

      // Create the order
      const order = await tx.order.create({
        data: {
          orderNumber,
          sellerId: session.user.id,
          customerId: customer.id,
          address: orderData.address,
          deliveryFeeId: orderData.deliveryFeeId,
          deliveryFeeAmount: 0, // In-store orders typically have no delivery fee
          totalPrice,
          status: "CONFIRMED", // POS orders are immediately confirmed
          paymentMethod: "CASH_ON_DELIVERY", // Default to cash for POS
          paymentStatus: "PAID", // POS orders are immediately paid
          fulfillmentWarehouseId: userWarehouse.managedWarehouse!.id,
          notes: orderData.notes
        }
      })

      // Create order items and update stock
      for (const item of orderData.items) {
        // Create order item
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: 0, // Will be set via productVariantAssignment relation
            productVariantAssignmentId: item.productVariantAssignmentId,
            warehouseStockId: item.warehouseStockId,
            quantity: item.quantity,
            price: item.price,
            totalPrice: item.price * item.quantity
          }
        })

        // Update warehouse stock
        await tx.warehouseStock.update({
          where: { id: item.warehouseStockId },
          data: {
            quantity: {
              decrement: item.quantity
            }
          }
        })

        // Create stock movement record
        await tx.stockMovement.create({
          data: {
            type: "SALE",
            productVariantAssignmentId: item.productVariantAssignmentId,
            quantity: item.quantity,
            fromLocation: "WAREHOUSE",
            fromWarehouseId: userWarehouse.managedWarehouse!.id,
            toLocation: "WAREHOUSE", // Sold from warehouse
            orderId: order.id,
            userId: session.user.id,
            notes: `POS sale: ${orderNumber}`
          }
        })
      }

      return order
    })

    // Fetch the complete order with all relations for the ticket
    const completeOrder = await db.order.findUnique({
      where: { id: result.id },
      include: {
        orderItems: {
          include: {
            productVariantAssignment: {
              include: {
                product: true,
                productVariant: {
                  include: {
                    color: true,
                    size: true,
                    customType: true
                  }
                }
              }
            }
          }
        },
        customer: true,
        fulfillmentWarehouse: true
      }
    }) as POSOrderWithDetails

    if (!completeOrder) {
      throw new Error("Failed to retrieve created order")
    }

    // Revalidate relevant cache tags
    revalidateTag("warehouse-stock")
    revalidateTag(`warehouse-${userWarehouse.managedWarehouse!.id}`)
    revalidateTag("orders")

    return { 
      success: true, 
      data: completeOrder 
    }

  } catch (error) {
    console.error("Error creating POS order:", error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to create order" 
    }
  }
}

// Search for customer by phone number
export async function searchCustomer(phone: string) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return { 
        success: false, 
        error: "Not authenticated" 
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasRole(session.user.id, "manager")
    if (!isManager) {
      return { 
        success: false, 
        error: "Insufficient permissions" 
      }
    }

    if (!phone?.trim()) {
      return { 
        success: false, 
        error: "Phone number is required" 
      }
    }

    // Search for customer by phone number
    const customer = await db.customer.findFirst({
      where: {
        phone: {
          equals: phone.trim(),
          mode: "insensitive"
        }
      },
      include: {
        _count: {
          select: {
            orders: true
          }
        }
      }
    })

    if (!customer) {
      return { 
        success: true, 
        data: null,
        message: "Customer not found" 
      }
    }

    return { 
      success: true, 
      data: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        orderCount: customer._count.orders,
        createdAt: customer.createdAt
      }
    }

  } catch (error) {
    console.error("Customer search error:", error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to search customer" 
    }
  }
}

// Create new customer
export async function createCustomer(customerData: { phone: string; name?: string }) {
  try {
    const session = await auth()
    
    if (!session?.user?.id) {
      return { 
        success: false, 
        error: "Not authenticated" 
      }
    }

    // Check if user is a warehouse manager
    const isManager = await hasRole(session.user.id, "manager")
    if (!isManager) {
      return { 
        success: false, 
        error: "Insufficient permissions" 
      }
    }

    if (!customerData.phone?.trim()) {
      return { 
        success: false, 
        error: "Phone number is required" 
      }
    }

    // Check if customer already exists
    const existingCustomer = await db.customer.findFirst({
      where: {
        phone: customerData.phone.trim()
      }
    })

    if (existingCustomer) {
      return { 
        success: false, 
        error: "Customer with this phone number already exists" 
      }
    }

    // Create new customer
    const newCustomer = await db.customer.create({
      data: {
        phone: customerData.phone.trim(),
        name: customerData.name?.trim() || null
      },
      include: {
        _count: {
          select: {
            orders: true
          }
        }
      }
    })

    return { 
      success: true, 
      data: {
        id: newCustomer.id,
        name: newCustomer.name,
        phone: newCustomer.phone,
        orderCount: newCustomer._count.orders,
        createdAt: newCustomer.createdAt
      }
    }

  } catch (error) {
    console.error("Customer creation error:", error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to create customer" 
    }
  }
}
