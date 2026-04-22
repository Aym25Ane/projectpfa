#!/usr/bin/env node

const { spawnSync } = require("node:child_process")

function adoptEnv(targetKey, candidates) {
  if (process.env[targetKey]) return

  for (const sourceKey of candidates) {
    const value = process.env[sourceKey]
    if (value) {
      process.env[targetKey] = value
      return
    }
  }
}

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: "pipe",
    encoding: "utf8",
    env: process.env,
  })

  return {
    code: result.status ?? 1,
    stdout: result.stdout || "",
    stderr: result.stderr || "",
    output: `${result.stdout || ""}\n${result.stderr || ""}`,
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isAdvisoryLockTimeout(output) {
  return output.includes("Error: P1002") && output.includes("pg_advisory_lock")
}

async function runDbPushWithRetry() {
  const maxAttempts = 5
  const waitMs = 10000

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const result = run("pnpm", [
      "exec",
      "prisma",
      "db",
      "push",
      "--accept-data-loss",
    ])

    if (result.code === 0) {
      process.stdout.write(result.stdout)
      process.stderr.write(result.stderr)
      return
    }

    const retryable = isAdvisoryLockTimeout(result.output)
    process.stdout.write(result.stdout)
    process.stderr.write(result.stderr)

    if (!retryable || attempt === maxAttempts) {
      process.exit(result.code || 1)
    }

    process.stderr.write(
      `\n[vercel-build] Advisory lock timeout during db push (attempt ${attempt}/${maxAttempts}). Retrying in ${waitMs / 1000}s...\n`
    )
    await sleep(waitMs)
  }
}

async function main() {
  adoptEnv("DATABASE_URL", ["POSTGRES_PRISMA_URL", "POSTGRES_URL"])
  adoptEnv("DATABASE_URL_UNPOOLED", [
    "POSTGRES_URL_NON_POOLING",
    "POSTGRES_URL",
  ])

  if (!process.env.DATABASE_URL_UNPOOLED) {
    process.stderr.write(
      "[vercel-build] Warning: DATABASE_URL_UNPOOLED is missing. Configure it to a non-pooling Neon URL for stable migrations.\n"
    )
  }

  await runDbPushWithRetry()

  const build = run("pnpm", ["run", "build"])
  process.stdout.write(build.stdout)
  process.stderr.write(build.stderr)

  process.exit(build.code || 0)
}

main().catch((error) => {
  process.stderr.write(`[vercel-build] Unexpected error: ${String(error)}\n`)
  process.exit(1)
})
