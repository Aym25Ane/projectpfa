/* eslint-disable @typescript-eslint/no-require-imports */

const { createPrismaClient } = require("./scripts/utils/create-prisma-client")

const prisma = createPrismaClient()

async function checkPrices() {
  try {
    const products = await prisma.product.findMany({
      select: {
        id: true,
        name: true,
        buyPrice: true,
        sellingPrice: true,
        posPrice: true,
        wareHousePrice: true,
      },
      take: 5, // Just check first 5 products
    })

    console.log("Product Prices:")
    products.forEach((product) => {
      console.log(`${product.name}:`)
      console.log(`  Buy Price: $${product.buyPrice}`)
      console.log(`  Warehouse Price: $${product.wareHousePrice}`)
      console.log(`  Selling Price: $${product.sellingPrice}`)
      console.log(`  POS Price: $${product.posPrice}`)
      console.log("---")
    })

    // Check warehouse stock
    const warehouseStocks = await prisma.warehouseStock.findMany({
      include: {
        productVariantAssignment: {
          include: {
            product: {
              select: {
                name: true,
                buyPrice: true,
                wareHousePrice: true,
              },
            },
          },
        },
      },
      take: 3,
    })

    console.log("\nWarehouse Stock Sample:")
    warehouseStocks.forEach((stock) => {
      const product = stock.productVariantAssignment.product
      console.log(
        `${product.name}: Qty=${stock.quantity}, Buy=$${product.buyPrice}, Warehouse=$${product.wareHousePrice}`
      )
    })
  } catch (error) {
    console.error("Error:", error)
  } finally {
    await prisma.$disconnect()
  }
}

checkPrices()
