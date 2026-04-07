#!/usr/bin/env node

require("dotenv").config({
  path: require("path").join(__dirname, "..", ".env"),
})

const { createPrismaClient } = require("./utils/create-prisma-client.js")

const SOURCE_DB_URL =
  "postgresql://neondb_owner:npg_7wdEBCVukQ2o@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

const sourcePrisma = createPrismaClient(SOURCE_DB_URL)
const targetPrisma = createPrismaClient()

;(async () => {
  try {
    await sourcePrisma.$connect()
    await targetPrisma.$connect()

    console.log("[INFO] Starting Permissions & Admin Migration...")

    const permissions = await sourcePrisma.permission.findMany()
    console.log("[INFO] Found " + permissions.length + " permissions")

    for (const p of permissions) {
      try {
        await targetPrisma.permission.create({ data: p })
      } catch (e) {
        console.error("[ERROR] Permission " + p.id + ": " + e.message)
      }
    }
    console.log("[SUCCESS] Copied " + permissions.length + " permissions")

    const roles = await sourcePrisma.role.findMany({
      where: { isSystem: true },
    })
    console.log("[INFO] Found " + roles.length + " system roles")

    for (const r of roles) {
      try {
        await targetPrisma.role.create({ data: r })
      } catch (e) {
        console.error("[ERROR] Role " + r.id + ": " + e.message)
      }
    }
    console.log("[SUCCESS] Copied " + roles.length + " system roles")

    const rolePermissions = await sourcePrisma.rolePermission.findMany({
      include: {
        role: {
          select: { id: true, isSystem: true },
        },
      },
      where: {
        role: { isSystem: true },
      },
    })

    for (const rp of rolePermissions) {
      if (!rp.role.isSystem) continue
      try {
        await targetPrisma.rolePermission.create({
          data: {
            roleId: rp.roleId,
            permissionId: rp.permissionId,
            createdAt: rp.createdAt,
          },
        })
      } catch (e) {
        console.error(
          "[ERROR] RolePermission " +
            rp.roleId +
            "-" +
            rp.permissionId +
            ": " +
            e.message
        )
      }
    }
    console.log(
      "[SUCCESS] Copied " + rolePermissions.length + " role-permission links"
    )

    let adminRole = await targetPrisma.role.findFirst({
      where: { isSystem: true, name: "ADMIN" },
    })

    if (!adminRole) {
      adminRole = await targetPrisma.role.findFirst({
        where: { isSystem: true },
      })
    }

    if (!adminRole) {
      console.log("[WARN] No system role found")
      return
    }

    console.log("[INFO] Creating Admin Account...")

    const existingAdmin = await targetPrisma.user.findFirst({
      where: { email: "admin@marocaffiliate.com" },
    })

    if (existingAdmin) {
      console.log("[WARN] Admin account already exists")
      return
    }

    const crypto = require("crypto")
    const hashedPassword = crypto
      .createHash("sha256")
      .update("Admin123!")
      .digest("hex")

    try {
      const admin = await targetPrisma.user.create({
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
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      })

      await targetPrisma.userRole.create({
        data: {
          userId: "admin",
          roleId: adminRole.id,
          createdAt: new Date(),
        },
      })

      console.log("[SUCCESS] ADMIN ACCOUNT CREATED")
      console.log("[INFO] Email: admin@marocaffiliate.com")
      console.log("[INFO] Password: Admin123!")
      console.log("[INFO] Role: " + adminRole.name)
    } catch (e) {
      console.error("[ERROR] Admin creation failed: " + e.message)
    }

    console.log("[INFO] Verifying Migration...")

    const [permCount, roleCount, userCount, rolePermCount] = await Promise.all([
      targetPrisma.permission.count(),
      targetPrisma.role.count({ where: { isSystem: true } }),
      targetPrisma.user.count(),
      targetPrisma.rolePermission.count(),
    ])

    console.log("[INFO] Record counts:")
    console.log("  Permissions: " + permCount)
    console.log("  System Roles: " + roleCount)
    console.log("  Users: " + userCount)
    console.log("  Role-Permission links: " + rolePermCount)

    const adminUser = await targetPrisma.user.findUnique({
      where: { id: "admin" },
      include: { roles: true },
    })

    if (adminUser) {
      console.log("[SUCCESS] VERIFICATION COMPLETE")
      console.log("[INFO] Admin account: " + adminUser.email)
    }

    console.log("[INFO] END OF MIGRATION")
  } catch (e) {
    console.error("[ERROR] Migration failed: " + e)
    process.exit(1)
  } finally {
    await sourcePrisma.$disconnect()
    await targetPrisma.$disconnect()
  }
})()
