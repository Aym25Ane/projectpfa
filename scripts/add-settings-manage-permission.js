/**
 * Safe script to add `settings:manage` permission and assign it to roles.
 *
 * Usage:
 *   node scripts/add-settings-manage-permission.js            # Dry run (no DB writes)
 *   node scripts/add-settings-manage-permission.js --apply    # Apply changes
 *
 * Optional:
 *   node scripts/add-settings-manage-permission.js --apply --roles=admin,manager
 */

/* eslint-disable @typescript-eslint/no-require-imports */

require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

const TARGET_PERMISSION = {
  name: "settings:manage",
  module: "account",
  description: "Manage operational settings",
}

function parseArgs() {
  const args = process.argv.slice(2)
  const apply = args.includes("--apply")

  const rolesArg = args.find((arg) => arg.startsWith("--roles="))
  const explicitRoles = rolesArg
    ? rolesArg
        .replace("--roles=", "")
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean)
    : null

  return { apply, explicitRoles }
}

async function getTargetRoles(explicitRoles) {
  if (explicitRoles?.length) {
    return prisma.role.findMany({
      where: { name: { in: explicitRoles } },
      select: { id: true, name: true },
    })
  }

  // Safe default: admin + manager + any role containing "warehouse"
  return prisma.role.findMany({
    where: {
      OR: [
        { name: { in: ["admin", "manager"] } },
        { name: { contains: "warehouse", mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true },
  })
}

async function main() {
  const { apply, explicitRoles } = parseArgs()

  console.log("🔒 settings:manage permission script")
  console.log("====================================")
  console.log(`Mode: ${apply ? "APPLY" : "DRY RUN"}`)

  const existingPermission = await prisma.permission.findUnique({
    where: { name: TARGET_PERMISSION.name },
    select: { id: true, name: true, module: true, description: true },
  })

  if (existingPermission) {
    console.log(`✅ Permission exists: ${existingPermission.name}`)
  } else {
    console.log(
      `➕ Permission missing and will be created: ${TARGET_PERMISSION.name}`
    )
  }

  const targetRoles = await getTargetRoles(explicitRoles)

  if (!targetRoles.length) {
    console.log("⚠️ No target roles found. Nothing to do.")
    return
  }

  console.log("\n🎯 Target roles:")
  for (const role of targetRoles) {
    console.log(`   - ${role.name}`)
  }

  let permissionId = existingPermission?.id

  if (!apply) {
    console.log("\n🧪 Dry run complete. No changes were written.")
    console.log("Run with --apply to persist changes.")
    return
  }

  // 1) Upsert permission
  const permission = await prisma.permission.upsert({
    where: { name: TARGET_PERMISSION.name },
    update: {
      module: TARGET_PERMISSION.module,
      description: TARGET_PERMISSION.description,
    },
    create: TARGET_PERMISSION,
    select: { id: true, name: true },
  })

  permissionId = permission.id

  // 2) Attach to roles idempotently
  let createdLinks = 0
  let existingLinks = 0

  for (const role of targetRoles) {
    const exists = await prisma.rolePermission.findUnique({
      where: {
        roleId_permissionId: {
          roleId: role.id,
          permissionId,
        },
      },
      select: { roleId: true },
    })

    if (exists) {
      existingLinks += 1
      console.log(`⏭️  Role already linked: ${role.name}`)
      continue
    }

    await prisma.rolePermission.create({
      data: {
        roleId: role.id,
        permissionId,
      },
    })

    createdLinks += 1
    console.log(`✅ Linked permission to role: ${role.name}`)
  }

  console.log("\n✨ Done")
  console.log(`Permission: ${TARGET_PERMISSION.name} (${permissionId})`)
  console.log(`Created links: ${createdLinks}`)
  console.log(`Existing links: ${existingLinks}`)
}

main()
  .catch((error) => {
    console.error("❌ Script failed:", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
