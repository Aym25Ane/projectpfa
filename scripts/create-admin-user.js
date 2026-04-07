#!/usr/bin/env node

require("dotenv").config({
  path: require("path").join(__dirname, "..", ".env"),
})
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

;(async function createAdmin() {
  try {
    await prisma.$connect()
    console.log("[INFO] Connected to database")

    const roles = await prisma.role.findMany()
    const adminRole = roles.find((r) => r.name === "ADMIN")

    let roleId

    if (adminRole) {
      roleId = adminRole.id
      console.log("[INFO] Using existing ADMIN role, ID:", roleId)
    } else {
      console.log("[INFO] Creating ADMIN role...")
      const created = await prisma.role.create({
        data: {
          name: "ADMIN",
          isSystem: true,
        },
      })
      roleId = created.id
      console.log("[SUCCESS] Created ADMIN role, ID:", roleId)
    }

    const existingAdmin = await prisma.user.findUnique({
      where: { id: "admin" },
    })

    if (existingAdmin) {
      console.log("[WARN] Admin user already exists, ID:", existingAdmin.id)
      console.log(
        "[INFO] Admin credentials: admin@marocaffiliate.com / Admin123!"
      )
      return
    }

    const crypto = require("crypto")
    const hashedPassword = crypto
      .createHash("sha256")
      .update("Admin123!")
      .digest("hex")

    console.log("[INFO] Creating admin user...")
    const adminUser = await prisma.user.create({
      data: {
        id: "admin",
        firstName: "System",
        lastName: "Administrator",
        email: "admin@marocaffiliate.com",
        password: hashedPassword,
        isVerifiedByAdmin: true,
        phone: "+212600000000",
        profileCompleteness: 100,
        language: "en",
        sellerType: "ADMIN",
        isTwoFactorEnable: false,
        sessionVersion: 1,
      },
    })

    await prisma.userRole.create({
      data: {
        userId: "admin",
        roleId: roleId,
        createdAt: new Date(),
      },
    })

    console.log("[SUCCESS] Created admin user")
    console.log("[INFO] Email: admin@marocaffiliate.com")
    console.log("[INFO] Password: Admin123!")
    console.log("[INFO] Role ID:", roleId)
  } catch (error) {
    console.error("[ERROR]", error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
})()

createAdmin()
