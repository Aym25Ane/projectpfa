const crypto = require('crypto');

const HASHED_PASSWORD = crypto.createHash('sha256').update('Admin123!').digest('hex');

async function main() {
  const createPrismaClient = require("../scripts/utils/create-prisma-client");
  
  const prisma = createPrismaClient();
  
  await prisma.\$connect();
  
  const roles = await prisma.role.findMany();
  
  const adminRole = roles.find(r => r.name === "ADMIN");
  
  if (!adminRole) {
    console.log("Creating ADMIN role...");
    const role = await prisma.role.create({
      data: {
        name: "ADMIN",
        isSystem: true,
      }
    });
    console.log("Created ADMIN role:", role.id);
  } else {
    console.log("ADMIN role already exists, using existing role");
  }
  
  const admin = await prisma.user.findUnique({
    where: { id: "admin" }
  });
  
  if (!admin) {
    console.log("Creating admin user...");
    const adminUser = await prisma.user.create({
      data: {
        id: "admin",
        firstName: "System",
        lastName: "Administrator",
        email: "admin@marocaffiliate.com",
        password: HASHED_PASSWORD,
        isVerifiedByAdmin: true,
        phone: "+212600000000",
        profileCompleteness: 100,
        language: "en",
        sellerType: "ADMIN",
        isTwoFactorEnable: false,
        sessionVersion: 1,
      }
    });
    
    const userRole = await prisma.userRole.create({
      data: {
        userId: "admin",
        roleId: adminRole.id,
      }
    });
    
    console.log("Created admin user:", admin.email);
    console.log("Password: Admin123!");
    console.log("Role:", adminRole.name);
  } else {
    console.log("Admin user already exists");
  }
  
  await prisma.\$disconnect();
}

main().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});
