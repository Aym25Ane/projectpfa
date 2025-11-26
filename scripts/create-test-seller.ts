import "dotenv/config"

import { db } from "@/lib/prisma"

async function main() {
  const phone = "+212708489703"

  const existing = await db.user.findFirst({
    where: {
      phone,
    },
  })

  if (existing) {
    console.log("Seller already exists:", existing.id)
    return existing.id
  }

  const user = await db.user.create({
    data: {
      phone,
      firstName: "Test",
      lastName: "Seller",
      email: `test-seller-${Date.now()}@example.com`,
      password: "",
      userRoles: {
        create: {
          role: {
            connect: {
              name: "seller",
            },
          },
        },
      },
    },
  })

  console.log("Created seller:", user.id)
  return user.id
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
