const crypto = require('crypto');

const HASHED_PASSWORD = crypto.createHash('sha256').update('Admin123!').digest('hex');

async function main() {
  const { Pool } = require('pg');
  const { PrismaPg } = require('@prisma/adapter-pg');
  const { PrismaClient } = require('@prisma/client');
  
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });
  
  await prisma.\$connect();
  
  const roles = await prisma.role.findMany();
  const adminRole = roles.find(r => r.name === 'ADMIN') || roles[0]);
  
  console.log('Found ADMIN role:', adminRole ? adminRole.id : 'NOT FOUND');
  
  if (adminRole) {
    const admin = await prisma.user.findUnique({
      where: { id: 'admin' }
    });
    
    if (!admin) {
      console.log('Creating ADMIN role first...');
      const role1 = await prisma.role.create({
        data: {
          name: 'ADMIN',
          isSystem: true,
        }
      });
      console.log('Created ADMIN role:', role1.id);
    } else {
      console.log('User admin already exists');
    }
  } else {
    console.log('Creating ADMIN role...');
    const role1 = await prisma.role.create({
      data: {
        name: 'ADMIN',
        isSystem: true,
      }
      });
    console.log('Created ADMIN role:', role1.id);
  }
  
  const admin = await prisma.user.findUnique({
    where: { id: 'admin' }
  });
  
  if (admin) {
    console.log('Admin user already exists');
  } else {
    console.log('Creating admin user...');
    const adminUser = await prisma.user.create({
      data: {
        id: 'admin',
        firstName: 'System',
        lastName: 'Administrator',
        email: 'admin@marocaffiliate.com',
        password: HASHED_PASSWORD,
        isVerifiedByAdmin: true,
        phone: '+212600000000',
        profileCompleteness: 100,
        language: 'en',
        sellerType: 'ADMIN',
        isTwoFactorEnable: false,
        sessionVersion: 1,
      }
    });
    
    const userRole = await prisma.userRole.create({
      data: {
        userId: 'admin',
        roleId: role1.id,
      }
    });
    
    console.log('Created admin user:', admin.email);
    console.log('Password: Admin123!');
    console.log('Role ID:', role1.id);
  }
  
  await prisma.\$disconnect();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
