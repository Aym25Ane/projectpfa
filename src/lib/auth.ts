import { auth } from "@/auth"

export async function getSession() {
  return await auth()
}

export async function authenticateUser() {
  const session = await getSession()

  if (!session || !session.user?.id) {
    throw new Error("Unauthorized user.")
  }

  return session.user
}
