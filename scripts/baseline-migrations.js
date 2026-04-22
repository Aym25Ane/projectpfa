#!/usr/bin/env node

const { execSync } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")

function run(cmd) {
  console.log(`[baseline] > ${cmd}`)
  execSync(cmd, { stdio: "inherit" })
}

function getMigrationDirs() {
  const migrationsDir = path.join(__dirname, "..", "prisma", "migrations")
  return fs
    .readdirSync(migrationsDir)
    .filter(
      (name) =>
        !name.startsWith(".") &&
        !name.endsWith(".toml") &&
        fs.statSync(path.join(migrationsDir, name)).isDirectory()
    )
    .sort()
}

function main() {
  if (!process.env.DATABASE_URL) {
    console.error(
      "[baseline] DATABASE_URL must be set to the production database."
    )
    console.error(
      "[baseline] Usage: DATABASE_URL=<prod-url> node scripts/baseline-migrations.js"
    )
    process.exit(1)
  }

  const migrations = getMigrationDirs()
  console.log(
    `[baseline] Found ${migrations.length} migrations to resolve as applied.`
  )

  for (const migration of migrations) {
    console.log(`[baseline] Resolving: ${migration}`)
    try {
      run(`pnpm exec prisma migrate resolve --applied "${migration}"`)
    } catch {
      console.warn(
        `[baseline] Warning: failed to resolve ${migration}. It may already be applied or the _prisma_migrations table needs to be created first.`
      )
      console.warn(
        `[baseline] Run "pnpm exec prisma migrate deploy" once first to create the migration tracking table, then re-run this script.`
      )
      process.exit(1)
    }
  }

  console.log(
    `[baseline] Done. All ${migrations.length} migrations marked as applied.`
  )
  console.log(
    `[baseline] Future deployments will use "prisma migrate deploy" to run only new migrations.`
  )
}

main()
