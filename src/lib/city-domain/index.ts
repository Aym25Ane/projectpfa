import { db } from "@/lib/prisma"

export function normalizeCityName(input: string): string {
  return input.trim().replace(/\s+/g, " ").toLowerCase()
}

export async function upsertCanonicalCity(cityName: string) {
  const trimmed = cityName.trim()
  if (!trimmed) {
    throw new Error("City name is required")
  }

  return await db.city.upsert({
    where: {
      normalizedName: normalizeCityName(trimmed),
    },
    update: {
      name: trimmed,
      isActive: true,
    },
    create: {
      name: trimmed,
      normalizedName: normalizeCityName(trimmed),
    },
  })
}
