#!/usr/bin/env node

require("dotenv").config();
const { PrismaClient } = require("@prisma/client");

const SOURCE_DB_URL = "postgresql://neondb_owner:npg_7wdEBCVukQ2o@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

const createPrismaClient = (url) => {
  const { Pool } = require("pg");
  const { PrismaPg } = require("@prisma/adapter-pg");
  const pool = new Pool({ connectionString: url });
  const adapter = PrismaPg(pool);
  const client = new PrismaClient({ adapter });
  client._engineConfig.activeDatasource = "db";
  client._engineConfig.datasources = { db: { url } };
  return client;
};

const sourcePrisma = createPrismaClient(SOURCE_DB_URL);
const targetPrisma = createPrismaClient(process.env.DATABASE_URL);

const log = {
  info: (msg) => console.log("[INFO] " + msg),
  success: (msg) => console.log("[SUCCESS] " + msg),
  error: (msg) => console.error("[ERROR] " + msg),
  warn: (msg) => console.warn("[WARN] " + msg),
};

const stats = { copied: {}, errors: [] };
const recordCopy = (table, count) => { stats.copied[table] = (stats.copied[table] || 0) + count; };
const recordError = (table, error) => { stats.errors.push({ table, error: error.message }); log.error(table + ": " + error.message); };

const migratePermissions = async () => {
  log.info("Copying Permissions...");
  const permissions = await sourcePrisma.permission.findMany({
    orderBy: { id: "asc" }
  });
  if (!permissions.length) return;
  for (const p of permissions) {
    try {
      await targetPrisma.permission.create({ data: {
        id: p.id,
        name: p.name,
        description: p.description,
        module: p.module,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      } });
    } catch (e) {
      recordError("Permission", e);
    }
  }
  recordCopy("Permission", permissions.length);
  log.success("Copied " + permissions.length + " permissions");
};

const migrateRoles = async () => {
  log.info("Copying System Roles...");
  const roles = await sourcePrisma.role.findMany({
    where: { isSystem: true },
    orderBy: { id: "asc" }
  });
  if (!roles.length) return;
  for (const r of roles) {
    try {
      await targetPrisma.role.create({ data: {
        id: r.id,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      } });
    } catch (e) {
      recordError("Role", e);
    }
  }
  recordCopy("Role (system)", roles.length);
  log.success("Copied " + roles.length + " system roles");
};

const migrateRolePermissions = async () => {
  log.info("Copying Role-Permission links...");
  const rolePermissions = await sourcePrisma.rolePermission.findMany({
    include: {
      role: {
        select: { id: true, isSystem: true }
      }
    },
    where: {
      role: { isSystem: true }
    }
  });
  if (!rolePermissions.length) return;
  for (const rp of rolePermissions) {
    if (!rp.role.isSystem) continue;
    try {
      await targetPrisma.rolePermission.create({ data: {
        roleId: rp.roleId,
        permissionId: rp.permissionId,
        createdAt: rp.createdAt,
      } });
    } catch (e) {
      recordError("RolePermission", e);
    }
  }
  recordCopy("RolePermission", rolePermissions.length);
  log.success("Copied " + rolePermissions.length + " role-permission links");
};

const createAdminAccount = async () => {
  log.info("Creating Admin Account...");
  const existingAdmin = await targetPrisma.user.findFirst({ where: { email: "admin@marocaffiliate.com" } });
  if (existingAdmin) {
    log.warn("Admin account already exists, skipping creation");
    return;
  }
  let adminRole = await targetPrisma.role.findFirst({
    where: { isSystem: true, name: "ADMIN" }
  });
  if (!adminRole) {
    adminRole = await targetPrisma.role.findFirst({ where: { isSystem: true } });
  }
  if (!adminRole) {
    log.warn("No system role found, cannot create admin user");
    return;
  }
  const crypto = require("crypto");
  const hashedPassword = crypto.createHash("sha256").update("Admin123!").digest("hex");
  try {
    const admin = await targetPrisma.user.create({ data: {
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
      } });
    await targetPrisma.userRole.create({ data: {
        userId: "admin",
        roleId: adminRole.id,
        createdAt: new Date(),
      } });
    log.success("Created admin account: " + admin.email);
    log.success("Login credentials:");
    log.info("  Email: admin@marocaffiliate.com");
    log.info("  Password: Admin123!");
    log.info("  Role: " + adminRole.name);
  } catch (e) {
    recordError("User/Admin", e);
  }
};

const verifyMigration = async () => {
  log.info("Verifying Migration...");
  try {
    const [permCount, roleCount, userCount, rolePermCount] = await Promise.all([
      targetPrisma.permission.count(),
      targetPrisma.role.count({ where: { isSystem: true } }),
      targetPrisma.user.count(),
      targetPrisma.rolePermission.count(),
    ]);
    log.info("Record counts:");
    log.info("  Permissions: " + permCount);
    log.info("  System Roles: " + roleCount);
    log.info("  Users: " + userCount);
    log.info("  Role-Permission links: " + rolePermCount);
    if (userCount > 0) {
      const adminUser = await targetPrisma.user.findUnique({ where: { id: "admin" }, include: { roles: true } });
      if (adminUser) {
        log.success("ADMIN ACCOUNT CREATED");
        log.success("Email: " + adminUser.email);
        log.success("Password: Admin123!");
        log.success("Role: " + adminRole.name);
      }
    }
    log.success("VERIFICATION COMPLETE");
  } catch (e) {
    log.error("Verification failed:", e);
  }
};

const runMigration = async () => {
  log.info("Starting Permissions & Admin Migration...");
  log.info("Source DB: " + SOURCE_DB_URL.replace(/:[^:]*@/, ":****@"));
  log.info("Target DB: " + process.env.DATABASE_URL.replace(/:[^:]*@/, ":****@"));
  try {
    await sourcePrisma.();
    await targetPrisma.();
    await migratePermissions();
    await migrateRoles();
    await migrateRolePermissions();
    await createAdminAccount();
    await verifyMigration();
    log.info("MIGRATION SUMMARY");
    log.info("Records Copied:");
    Object.entries(stats.copied).forEach(([table, count]) => {
      log.info("  " + table + ": " + count);
    });
    if (stats.errors.length > 0) {
      log.error("Errors: " + stats.errors.length);
      stats.errors.forEach(({ table, error }, i) => {
        log.error((i + 1) + ". " + table + ": " + error);
      });
    }
    log.info("END OF MIGRATION");
  } catch (error) {
    log.error("Migration failed:", error);
    process.exit(1);
  } finally {
    await sourcePrisma.();
    await targetPrisma.();
  }
};

runMigration();
