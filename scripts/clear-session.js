/* eslint-disable @typescript-eslint/no-require-imports */

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function clearSessionAndFixPermissions() {
  try {
    console.log("🔧 Clearing sessions and fixing admin permissions...")

    // Find the admin user
    const adminUser = await prisma.user.findUnique({
      where: { email: "admin@example.com" },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!adminUser) {
      console.log("❌ Admin user not found")
      return
    }

    console.log("👤 Found admin user:", {
      id: adminUser.id,
      email: adminUser.email,
      roles: adminUser.userRoles.map((ur) => ur.role.name),
    })

    // Check current permissions
    const currentPermissions = adminUser.userRoles.flatMap((ur) =>
      ur.role.permissions.map((rp) => rp.permission.name)
    )

    console.log(
      "🔑 Current permissions:",
      currentPermissions.slice(0, 5),
      "..."
    )

    // Check if admin has dashboard access permission
    const hasDashboardAccess = currentPermissions.includes(
      "dashboard:admin:access"
    )
    console.log("🏠 Has dashboard:admin:access:", hasDashboardAccess)

    // Clear all sessions and accounts for this user
    console.log("🗑️ Clearing sessions...")
    await prisma.session.deleteMany({
      where: { userId: adminUser.id },
    })

    await prisma.account.deleteMany({
      where: { userId: adminUser.id },
    })

    // Clear verification tokens
    await prisma.verificationToken.deleteMany({
      where: { email: adminUser.email },
    })

    // Clear password reset tokens
    await prisma.passwordResetToken.deleteMany({
      where: { email: adminUser.email },
    })

    // Clear two factor tokens
    await prisma.twoFactorToken.deleteMany({
      where: { email: adminUser.email },
    })

    // Update session version to invalidate any cached sessions
    await prisma.user.update({
      where: { id: adminUser.id },
      data: {
        sessionVersion: adminUser.sessionVersion + 1,
        isVerifiedByAdmin: true,
        emailVerified: new Date(),
      },
    })

    console.log("✅ Sessions cleared successfully!")
    console.log(
      "🔄 Session version incremented to:",
      adminUser.sessionVersion + 1
    )

    // Verify the admin role has all necessary permissions
    const adminRole = await prisma.role.findUnique({
      where: { name: "admin" },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    })

    if (adminRole) {
      const adminPermissions = adminRole.permissions.map(
        (rp) => rp.permission.name
      )
      console.log(
        "🛡️ Admin role permissions:",
        adminPermissions.length,
        "total"
      )

      if (!adminPermissions.includes("dashboard:admin:access")) {
        console.log("⚠️ Admin role missing dashboard:admin:access permission")

        // Find the permission
        const dashboardPermission = await prisma.permission.findUnique({
          where: { name: "dashboard:admin:access" },
        })

        if (dashboardPermission) {
          await prisma.rolePermission.upsert({
            where: {
              roleId_permissionId: {
                roleId: adminRole.id,
                permissionId: dashboardPermission.id,
              },
            },
            update: {},
            create: {
              roleId: adminRole.id,
              permissionId: dashboardPermission.id,
            },
          })
          console.log(
            "✅ Added dashboard:admin:access permission to admin role"
          )
        }
      }
    }

    console.log("\n🎉 All done! You can now login again with:")
    console.log("📧 Email: admin@example.com")
    console.log("🔑 Password: password123")
    console.log("\n💡 If you still have issues, try:")
    console.log("1. Clear your browser cookies")
    console.log("2. Restart the development server")
    console.log("3. Use an incognito/private window")
  } catch (error) {
    console.error("❌ Error:", error)
  } finally {
    await prisma.$disconnect()
  }
}

clearSessionAndFixPermissions()
