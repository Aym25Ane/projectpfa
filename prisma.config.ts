import "dotenv/config"

import path from "node:path"

import { defineConfig, env } from "prisma/config"

export default defineConfig({
  schema: path.join("prisma", "schema.prisma"),
  migrations: {
    path: path.join("prisma", "migrations"),
    seed: "node prisma/seed.js",
  },
  datasource: {
    // Use unpooled connection for migrations (better for DDL operations)
    url: env("DATABASE_URL_UNPOOLED") || env("DATABASE_URL"),
  },
})
