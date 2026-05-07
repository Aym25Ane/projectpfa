// scripts/create-test-delivery-personnel.js
// Run with: node scripts/create-test-delivery-personnel.js

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")
const bcrypt = require("bcryptjs")

const prisma = createPrismaClient()

async function main() {
  console.log("🚀 Creating test delivery personnel account...")

  try {
    // Check if we have a warehouse
    const warehouse = await prisma.warehouse.findFirst({
      orderBy: { id: "asc" },
    })

    if (!warehouse) {
      console.error("❌ No warehouse found. Please create a warehouse first.")
      process.exit(1)
    }

    console.log(`📦 Using warehouse: ${warehouse.name} (ID: ${warehouse.id})`)

    // Check if the DELIVERY_PERSONNEL role exists
    const role = await prisma.role.findUnique({
      where: { name: "DELIVERY_PERSONNEL" },
    })

    if (!role) {
      console.error(
        "❌ DELIVERY_PERSONNEL role not found. Please run add-delivery-personnel-permissions.js first."
      )
      process.exit(1)
    }

    // Check if test user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: "delivery@nourhijab.test" },
    })

    if (existingUser) {
      console.log(
        "ℹ️  Test delivery user already exists, checking personnel record..."
      )

      // Check if they already have a personnel record
      const existingPersonnel = await prisma.deliveryPersonnel.findUnique({
        where: { userId: existingUser.id },
      })

      if (existingPersonnel) {
        console.log("✅ Delivery personnel already set up!")
        console.log("\n📱 Test Account Details:")
        console.log("   Email: delivery@nourhijab.test")
        console.log("   Password: delivery123")
        console.log(`   Warehouse: ${warehouse.name}`)
        return
      }

      // Create personnel record for existing user
      await prisma.deliveryPersonnel.create({
        data: {
          userId: existingUser.id,
          warehouseId: warehouse.id,
          phoneNumber: "+212600000001",
          vehicleType: "MOTORCYCLE",
          isActive: true,
          isAvailable: true,
          isOnDuty: false,
          warehouseAssignments: {
            create: {
              warehouseId: warehouse.id,
            },
          },
        },
      })

      console.log("✅ Created delivery personnel record for existing user!")
      console.log("\n📱 Test Account Details:")
      console.log("   Email: delivery@nourhijab.test")
      console.log("   Password: delivery123")
      console.log(`   Warehouse: ${warehouse.name}`)
      return
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash("delivery123", 10)

    // Create the test user with role in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create user
      const user = await tx.user.create({
        data: {
          email: "delivery@nourhijab.test",
          emailVerified: new Date(),
          password: hashedPassword,
          firstName: "Test",
          lastName: "Delivery",
          phone: "+212600000001",
        },
      })

      // Assign role
      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
        },
      })

      // Create delivery personnel record
      const personnel = await tx.deliveryPersonnel.create({
        data: {
          userId: user.id,
          warehouseId: warehouse.id,
          phoneNumber: "+212600000001",
          vehicleType: "MOTORCYCLE",
          isActive: true,
          isAvailable: true,
          isOnDuty: false,
          warehouseAssignments: {
            create: {
              warehouseId: warehouse.id,
            },
          },
        },
      })

      return { user, personnel }
    })

    console.log("✅ Created test delivery personnel account!")
    console.log("\n📱 Test Account Details:")
    console.log("   Email: delivery@nourhijab.test")
    console.log("   Password: delivery123")
    console.log(`   Warehouse: ${warehouse.name}`)
    console.log(`   User ID: ${result.user.id}`)
    console.log(`   Personnel ID: ${result.personnel.id}`)
  } catch (error) {
    console.error("❌ Error:", error)
    throw error
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
