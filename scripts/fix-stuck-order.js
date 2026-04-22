// Fix order stuck in PROCESSING that already has approved internal delivery
const { PrismaClient } = require("@prisma/client")

const prisma = new PrismaClient()

async function main() {
  const orderNumber = process.argv[2]

  if (!orderNumber) {
    console.log("Usage: node scripts/fix-stuck-order.js <orderNumber>")
    console.log(
      "Example: node scripts/fix-stuck-order.js Admin_2026-01-14_464485"
    )
    process.exit(1)
  }

  console.log(`Looking for order: ${orderNumber}`)

  const order = await prisma.order.findFirst({
    where: { orderNumber },
    include: {
      internalDelivery: {
        include: {
          deliveryPersonnel: true,
          requests: true,
        },
      },
    },
  })

  if (!order) {
    console.log("Order not found")
    process.exit(1)
  }

  console.log(`\nOrder found:`)
  console.log(`  ID: ${order.id}`)
  console.log(`  Status: ${order.status}`)
  console.log(`  Internal Delivery: ${order.internalDelivery ? "Yes" : "No"}`)

  if (order.internalDelivery) {
    console.log(`  Internal Delivery Status: ${order.internalDelivery.status}`)
    console.log(
      `  Personnel Assigned: ${order.internalDelivery.deliveryPersonnelId ? "Yes" : "No"}`
    )

    const approvedRequest = order.internalDelivery.requests.find(
      (r) => r.status === "APPROVED"
    )
    if (approvedRequest) {
      console.log(`  Has Approved Request: Yes`)
    }
  }

  // If order is PROCESSING/CONFIRMED but has internal delivery with personnel assigned, fix it
  if (
    (order.status === "PROCESSING" || order.status === "CONFIRMED") &&
    order.internalDelivery &&
    order.internalDelivery.deliveryPersonnelId
  ) {
    console.log(`\n🔧 Fixing: Updating order status to IN_DELIVERY...`)

    await prisma.order.update({
      where: { id: order.id },
      data: { status: "IN_DELIVERY" },
    })

    console.log(`✅ Order status updated to IN_DELIVERY`)
  } else {
    console.log(`\nNo fix needed or cannot auto-fix.`)
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
