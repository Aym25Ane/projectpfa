import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"

import { db } from "@/lib/prisma"
import { SignInSchema } from "@/schemas/sign-in-schema"

export async function POST(req: Request) {
  const body = await req.json()
  const parsedData = SignInSchema.safeParse(body)

  // If validation fails, return an error response with a 400 status
  if (!parsedData.success) {
    return NextResponse.json(
      { message: "Invalid input data" }, 
      { status: 400 }
    )
  }

  const { email, password } = parsedData.data

  try {
    // Find user by email in the database
    const user = await db.user.findUnique({
      where: { email },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true
                  }
                }
              }
            }
          }
        }
      }
    })

    // Check if user exists
    if (!user) {
      return NextResponse.json(
        { message: "Invalid email or password" },
        { status: 401 }
      )
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      return NextResponse.json(
        { message: "Invalid email or password" },
        { status: 401 }
      )
    }

    // Check if user is verified by admin (if your system requires it)
    if (!user.isVerifiedByAdmin) {
      return NextResponse.json(
        { message: "Account not verified by admin. Please contact support." },
        { status: 403 }
      )
    }

    // Prepare user data for response (exclude sensitive information)
    const userData = {
      id: user.id,
      name: `${user.firstName} ${user.lastName}`,
      email: user.email,
      avatar: user.image || "/images/avatars/male-01.svg", // Default avatar
      status: "ONLINE", // You can add this field to your User model if needed
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      isVerifiedByAdmin: user.isVerifiedByAdmin,
      roles: user.userRoles.map(userRole => ({
        id: userRole.role.id,
        name: userRole.role.name,
        permissions: userRole.role.permissions.map(rp => rp.permission.name)
      }))
    }

    // Return success response with user data
    return NextResponse.json(userData, { status: 200 })

  } catch (error) {
    console.error("Error during sign-in:", error)
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    )
  }
}
