#!/usr/bin/env node

require("dotenv").config()
const { PrismaClient } = require("@prisma/client")

const SOURCE_DB_URL =
  "postgresql://neondb_owner:npg_7wdEBCVukQ2o@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

const createPrismaClient = (url) => {
  const { Pool } = require("pg")
  const { PrismaPg } = require("@prisma/adapter-pg")
  const pool = new Pool({ connectionString: url })
  const adapter = new PrismaPg(pool)
  const client = new PrismaClient({ adapter })
  client._engineConfig.activeDatasource = "db"
  client._engineConfig.datasources = { db: { url } }
  return client
}

const sourcePrisma = createPrismaClient(SOURCE_DB_URL)
const targetPrisma = createPrismaClient(process.env.DATABASE_URL)

const log = {
  info: (msg) => console.log("[INFO] " + msg),
  success: (msg) => console.log("[SUCCESS] " + msg),
  error: (msg) => console.error("[ERROR] " + msg),
  warn: (msg) => console.warn("[WARN] " + msg),
}

const stats = { copied: {}, errors: [] }
const recordCopy = (table, count) => {
  stats.copied[table] = (stats.copied[table] || 0) + count
}
const recordError = (table, error) => {
  stats.errors.push({ table, error })
  log.error(table + ": " + error.message)
}

const run = async () => {
  log.info("Starting Data Migration...")

  try {
    await sourcePrisma.$connect()
    await targetPrisma.$connect()

    const existingUserIds = (
      await targetPrisma.user.findMany({ select: { id: true } })
    ).map((u) => u.id)
    const existingProductIds = (
      await targetPrisma.product.findMany({ select: { id: true } })
    ).map((p) => p.id)

    // Users (only those with system roles)
    const sourceUsers = await sourcePrisma.$queryRawUnsafe(
      'SELECT DISTINCT u.* FROM "User" u JOIN "UserRole" ur ON u.id = ur.userId JOIN "Role" r ON r.id = ur.roleId WHERE r.isSystem = true'
    )
    const usersToInsert = sourceUsers.filter(
      (u) => !existingUserIds.includes(u.id)
    )

    if (usersToInsert.length > 0) {
      for (const u of usersToInsert) {
        try {
          await targetPrisma.$executeRawUnsafe(
            'INSERT INTO "User" (id, firstName, lastName, email, password, emailVerified, image, phone, isVerifiedByAdmin, isTeamMemberAccount, mustChangePassword, storeName, bankName, bankAccountNumber, bankAccountHolderName, iban, address, city, postalCode, country, secondaryPhone, whatsappNumber, dateOfBirth, gender, profileCompleteness, notifications, language, timezone, affiliateId, managedWarehouseId, invitedByWarehouseId, sellerType, isTwoFactorEnable, sessionVersion, createdAt, updatedAt) VALUES (' +
              u.id +
              ", " +
              (u.firstName || "").replace(/'/g, "''") +
              ", " +
              (u.lastName || "").replace(/'/g, "''") +
              ", " +
              (u.email || "").replace(/'/g, "''") +
              ", " +
              (u.password || "").replace(/'/g, "''") +
              ", " +
              (u.emailVerified ? u.emailVerified.toISOString() : "NULL") +
              ", " +
              (u.image || "").replace(/'/g, "''") +
              ", " +
              (u.phone || "").replace(/'/g, "''") +
              ", " +
              u.isVerifiedByAdmin +
              ", " +
              u.isTeamMemberAccount +
              ", " +
              u.mustChangePassword +
              ", " +
              (u.storeName || "").replace(/'/g, "''") +
              ", " +
              (u.bankName || "").replace(/'/g, "''") +
              ", " +
              (u.bankAccountNumber || "").replace(/'/g, "''") +
              ", " +
              (u.bankAccountHolderName || "").replace(/'/g, "''") +
              ", " +
              (u.iban || "").replace(/'/g, "''") +
              ", " +
              (u.address || "").replace(/'/g, "''") +
              ", " +
              (u.city || "").replace(/'/g, "''") +
              ", " +
              (u.postalCode || "").replace(/'/g, "''") +
              ", " +
              (u.country || "").replace(/'/g, "''") +
              ", " +
              (u.secondaryPhone || "").replace(/'/g, "''") +
              ", " +
              (u.whatsappNumber || "").replace(/'/g, "''") +
              ", " +
              (u.dateOfBirth ? u.dateOfBirth.toISOString() : "NULL") +
              ", " +
              (u.gender || "NULL") +
              ", " +
              u.profileCompleteness +
              ", " +
              (u.notifications
                ? String(u.notifications).replace(/'/g, "''")
                : "NULL") +
              ", " +
              (u.language || "").replace(/'/g, "''") +
              ", " +
              (u.timezone || "").replace(/'/g, "''") +
              ", " +
              (u.affiliateId || "NULL") +
              ", NULL, NULL, " +
              (u.sellerType || "NULL") +
              ", " +
              u.isTwoFactorEnable +
              ", " +
              u.sessionVersion +
              ", " +
              u.createdAt.toISOString() +
              ", " +
              u.updatedAt.toISOString() +
              ")"
          )
        } catch (e) {
          recordError("User", e)
        }
      }
      recordCopy("User", usersToInsert.length)
      log.success("Copied " + usersToInsert.length + " users")
    } else {
      log.warn("All users already exist or no users with system roles found")
    }

    // Products
    const products = await sourcePrisma.product.findMany()
    const productsToInsert = products.filter(
      (p) => !existingProductIds.includes(p.id)
    )

    if (productsToInsert.length > 0) {
      for (const p of productsToInsert) {
        try {
          const imagesStr = p.images ? String(p.images) : "NULL"
          await targetPrisma.$executeRawUnsafe(
            'INSERT INTO "Product" (id, name, providerId, code, categoryId, buyPrice, sellingPrice, oldPrice, posPrice, wareHousePrice, images, video, description, ratingStars, status, minimumSellerType, variantType, isPublic, allowedSellerIds, createdAt, updatedAt) VALUES (' +
              p.id +
              ", " +
              (p.name || "").replace(/'/g, "''") +
              ", NULL, " +
              (p.code || "").replace(/'/g, "''") +
              ", " +
              p.categoryId +
              ", " +
              p.buyPrice +
              ", " +
              p.sellingPrice +
              ", " +
              (p.oldPrice || "NULL") +
              ", " +
              p.posPrice +
              ", " +
              p.wareHousePrice +
              ", " +
              imagesStr +
              ", " +
              (p.video || "").replace(/'/g, "''") +
              ", " +
              (p.description || "").replace(/'/g, "''") +
              ", " +
              p.ratingStars +
              ", " +
              p.status +
              ", " +
              p.minimumSellerType +
              ", " +
              p.variantType +
              ", true, [], " +
              p.createdAt.toISOString() +
              ", " +
              p.updatedAt.toISOString() +
              ")"
          )
        } catch (e) {
          recordError("Product", e)
        }
      }
      recordCopy("Product", productsToInsert.length)
      log.success("Copied " + productsToInsert.length + " products")
    } else {
      log.warn("No products to copy")
    }

    log.info("\n=== SUMMARY ===")
    Object.entries(stats.copied).forEach(([t, c]) =>
      log.info("  " + t + ": " + c)
    )

    if (stats.errors.length > 0) {
      log.error("\nErrors: " + stats.errors.length)
      stats.errors.forEach(({ table, error }, i) =>
        log.error("  " + (i + 1) + ". " + table + ": " + error)
      )
    }

    log.info("\n=== END ===")
  } catch (e) {
    log.error("Migration failed:", e)
    process.exit(1)
  } finally {
    await sourcePrisma.$disconnect()
    await targetPrisma.$disconnect()
  }
}

run()
