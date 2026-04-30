import type { UserType } from "@/types"

import { db } from "@/lib/prisma"

export const userData: UserType = {
  id: "1",
  firstName: "John",
  lastName: "Doe",
  name: "John Doe",
  password: "StrongPass123",
  username: "john.doe",
  role: "Next.js Developer",
  avatar: "/images/avatars/male-01.svg",
  background: "",
  status: "ONLINE",
  phoneNumber: "+15558675309",
  email: "john.doe@example.com",
  state: "California",
  country: "United States",
  address: "123 Main Street, Apt 4B",
  zipCode: "90210",
  language: "English",
  timeZone: "GMT+08:00",
  currency: "DH",
  organization: "Tech Innovations Inc.",
  twoFactorAuth: false,
  loginAlerts: true,
  accountReoveryOption: "email",
  connections: 1212,
  followers: 3300,
}

export const getUserByEmail = async (email: string) => {
  try {
    const user = await db.user.findUnique({ where: { email } })
    return user
  } catch {
    return null
  }
}
export const getUserByPhone = async (phone: string) => {
  try {
    const user = await db.user.findUnique({ where: { phone } })
    return user
  } catch {
    return null
  }
}
export const getUserById = async (id: string) => {
  try {
    const user = await db.user.findUnique({ where: { id } })
    return user
  } catch {
    return null
  }
}
