#!/usr/bin/env node

const bcrypt = require("bcryptjs")
const path = require("path")
const dotenv = require("dotenv")
const { Pool } = require("pg")
const { PrismaPg } = require("@prisma/adapter-pg")
const { PrismaClient } = require("@prisma/client")

dotenv.config({ path: path.join(__dirname, "..", ".env") })

const SOURCE_DB_URL =
  "postgresql://neondb_owner:npg_7wdEBCVukQ2o@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

const TARGET_DB_URL = process.env.DATABASE_URL
const ADMIN_EMAIL = "admin@marocaffiliate.com"
const ADMIN_PASSWORD = "Admin123!"

const createPrismaClientForUrl = (databaseUrl) => {
  if (!databaseUrl) {
    throw new Error("Database URL is missing")
  }

  const pool = new Pool({ connectionString: databaseUrl })
  const adapter = new PrismaPg(pool)
  const client = new PrismaClient({ adapter })

  client._engineConfig.activeDatasource = "db"
  client._engineConfig.datasources = { db: { url: databaseUrl } }

  return { client, pool }
}

const log = {
  info: (msg) => console.log(`[INFO] ${msg}`),
  success: (msg) => console.log(`[SUCCESS] ${msg}`),
  warn: (msg) => console.log(`[WARN] ${msg}`),
  error: (msg) => console.error(`[ERROR] ${msg}`),
}

const maskUrl = (url) => {
  try {
    const parsed = new URL(url)
    if (parsed.password) {
      parsed.password = "****"
    }
    return parsed.toString()
  } catch {
    return "<invalid-url>"
  }
}

const hashPassword = async (password) => {
  return bcrypt.hash(password, 12)
}

const run = async () => {
  if (!TARGET_DB_URL) {
    throw new Error("DATABASE_URL is not set in .env")
  }

  const source = createPrismaClientForUrl(SOURCE_DB_URL)
  const target = createPrismaClientForUrl(TARGET_DB_URL)

  const summary = {
    source: {
      permissions: 0,
      systemRoles: 0,
      systemRolePermissions: 0,
    },
    migrated: {
      permissions: 0,
      systemRoles: 0,
      systemRolePermissions: 0,
    },
    verification: {
      targetPermissions: 0,
      targetSystemRoles: 0,
      targetSystemRolePermissions: 0,
      adminExists: false,
      adminRoleName: null,
    },
    admin: {
      created: false,
      skipped: false,
      userId: null,
      roleId: null,
      roleName: null,
      sellerTypeUsed: null,
    },
    errors: [],
  }

  try {
    log.info("Starting complete RBAC + admin migration")
    log.info(`Source DB: ${maskUrl(SOURCE_DB_URL)}`)
    log.info(`Target DB: ${maskUrl(TARGET_DB_URL)}`)

    await source.client.$connect()
    await target.client.$connect()

    log.info("Fetching source permissions")
    const sourcePermissions = await source.client.permission.findMany({
      orderBy: { id: "asc" },
    })
    summary.source.permissions = sourcePermissions.length

    for (const permission of sourcePermissions) {
      const conflictingPermission = await target.client.permission.findUnique({
        where: { name: permission.name },
        select: { id: true },
      })

      if (conflictingPermission && conflictingPermission.id !== permission.id) {
        await target.client.permission.delete({
          where: { id: conflictingPermission.id },
        })
      }

      await target.client.permission.upsert({
        where: { id: permission.id },
        update: {
          name: permission.name,
          description: permission.description,
          module: permission.module,
          createdAt: permission.createdAt,
          updatedAt: permission.updatedAt,
        },
        create: {
          id: permission.id,
          name: permission.name,
          description: permission.description,
          module: permission.module,
          createdAt: permission.createdAt,
          updatedAt: permission.updatedAt,
        },
      })
    }
    summary.migrated.permissions = sourcePermissions.length
    log.success(`Permissions migrated: ${summary.migrated.permissions}`)

    log.info("Fetching source system roles")
    const sourceSystemRoles = await source.client.role.findMany({
      where: { isSystem: true },
      orderBy: { id: "asc" },
    })
    summary.source.systemRoles = sourceSystemRoles.length

    for (const role of sourceSystemRoles) {
      const conflictingRole = await target.client.role.findUnique({
        where: { name: role.name },
        select: { id: true },
      })

      if (conflictingRole && conflictingRole.id !== role.id) {
        await target.client.role.delete({
          where: { id: conflictingRole.id },
        })
      }

      await target.client.role.upsert({
        where: { id: role.id },
        update: {
          name: role.name,
          description: role.description,
          isSystem: role.isSystem,
          createdAt: role.createdAt,
          updatedAt: role.updatedAt,
        },
        create: {
          id: role.id,
          name: role.name,
          description: role.description,
          isSystem: role.isSystem,
          createdAt: role.createdAt,
          updatedAt: role.updatedAt,
        },
      })
    }
    summary.migrated.systemRoles = sourceSystemRoles.length
    log.success(`System roles migrated: ${summary.migrated.systemRoles}`)

    log.info("Fetching source role-permission links for system roles")
    const sourceSystemRolePermissions =
      await source.client.rolePermission.findMany({
        where: {
          role: { isSystem: true },
        },
        select: {
          roleId: true,
          permissionId: true,
          createdAt: true,
        },
        orderBy: [{ roleId: "asc" }, { permissionId: "asc" }],
      })
    summary.source.systemRolePermissions = sourceSystemRolePermissions.length

    await target.client.rolePermission.deleteMany({
      where: { role: { isSystem: true } },
    })

    if (sourceSystemRolePermissions.length > 0) {
      await target.client.rolePermission.createMany({
        data: sourceSystemRolePermissions.map((rolePermission) => ({
          roleId: rolePermission.roleId,
          permissionId: rolePermission.permissionId,
          createdAt: rolePermission.createdAt,
        })),
      })
    }
    summary.migrated.systemRolePermissions = sourceSystemRolePermissions.length
    log.success(
      `System role-permission links migrated: ${summary.migrated.systemRolePermissions}`
    )

    log.info("Creating admin account if missing")
    const existingAdmin = await target.client.user.findUnique({
      where: { email: ADMIN_EMAIL },
      select: {
        id: true,
        email: true,
        password: true,
      },
    })

    if (existingAdmin) {
      summary.admin.skipped = true
      summary.admin.userId = existingAdmin.id
      log.warn(
        `Admin user already exists (${existingAdmin.email}), skipping create`
      )

      if (!existingAdmin.password.startsWith("$2")) {
        const bcryptPassword = await hashPassword(ADMIN_PASSWORD)
        await target.client.user.update({
          where: { id: existingAdmin.id },
          data: { password: bcryptPassword },
        })
        log.success("Updated existing admin password to bcrypt hash")
      }
    } else {
      let adminRole = await target.client.role.findFirst({
        where: { name: "ADMIN", isSystem: true },
        orderBy: { createdAt: "asc" },
      })

      if (!adminRole) {
        adminRole = await target.client.role.findFirst({
          where: { isSystem: true },
          orderBy: { createdAt: "asc" },
        })
      }

      if (!adminRole) {
        throw new Error(
          "No system role exists in target database; cannot link admin account"
        )
      }

      const adminDataBase = {
        firstName: "System",
        lastName: "Administrator",
        email: ADMIN_EMAIL,
        phone: "+212600000000",
        profileCompleteness: 100,
        language: "en",
        isTwoFactorEnable: false,
        sessionVersion: 1,
        isVerifiedByAdmin: true,
      }

      let newAdmin
      try {
        const adminPasswordHash = await hashPassword(ADMIN_PASSWORD)
        newAdmin = await target.client.user.create({
          data: {
            ...adminDataBase,
            password: adminPasswordHash,
            sellerType: "ADMIN",
          },
          select: { id: true, email: true },
        })
        summary.admin.sellerTypeUsed = "ADMIN"
      } catch (sellerTypeError) {
        if (!String(sellerTypeError?.message).includes("sellerType")) {
          throw sellerTypeError
        }

        log.warn(
          "sellerType=ADMIN is not available in this schema; using sellerType=NORMAL"
        )

        newAdmin = await target.client.user.create({
          data: {
            ...adminDataBase,
            password: await hashPassword(ADMIN_PASSWORD),
            sellerType: "NORMAL",
          },
          select: { id: true, email: true },
        })
        summary.admin.sellerTypeUsed = "NORMAL"
      }

      await target.client.userRole.upsert({
        where: {
          userId_roleId: {
            userId: newAdmin.id,
            roleId: adminRole.id,
          },
        },
        update: {},
        create: {
          userId: newAdmin.id,
          roleId: adminRole.id,
        },
      })

      summary.admin.created = true
      summary.admin.userId = newAdmin.id
      summary.admin.roleId = adminRole.id
      summary.admin.roleName = adminRole.name
      log.success(
        `Admin user created (${newAdmin.email}) with role ${adminRole.name}`
      )
    }

    const [
      targetPermissions,
      targetSystemRoles,
      targetSystemRolePermissions,
      adminUserWithRole,
    ] = await Promise.all([
      target.client.permission.count(),
      target.client.role.count({ where: { isSystem: true } }),
      target.client.rolePermission.count({
        where: { role: { isSystem: true } },
      }),
      target.client.user.findUnique({
        where: { email: ADMIN_EMAIL },
        select: {
          id: true,
          email: true,
          userRoles: {
            include: {
              role: {
                select: { id: true, name: true },
              },
            },
          },
        },
      }),
    ])

    summary.verification.targetPermissions = targetPermissions
    summary.verification.targetSystemRoles = targetSystemRoles
    summary.verification.targetSystemRolePermissions =
      targetSystemRolePermissions
    summary.verification.adminExists = Boolean(adminUserWithRole)

    const linkedRole =
      adminUserWithRole?.userRoles.find(
        (userRole) => userRole.role?.name === "ADMIN"
      ) || adminUserWithRole?.userRoles[0]

    if (linkedRole?.role) {
      summary.verification.adminRoleName = linkedRole.role.name
    }

    log.info("Verification complete")
    console.log("\n=== MIGRATION RESULT ===")
    console.log(JSON.stringify(summary, null, 2))

    if (summary.verification.targetPermissions !== 92) {
      log.warn(
        `Expected 92 permissions in target, found ${summary.verification.targetPermissions}`
      )
    }
  } catch (error) {
    summary.errors.push(error.message)
    log.error(`Migration failed: ${error.message}`)
    console.log("\n=== MIGRATION RESULT (WITH ERRORS) ===")
    console.log(JSON.stringify(summary, null, 2))
    process.exitCode = 1
  } finally {
    await Promise.allSettled([
      source.client.$disconnect(),
      target.client.$disconnect(),
      source.pool.end(),
      target.pool.end(),
    ])
    log.info("Database connections closed")
  }
}

run()
