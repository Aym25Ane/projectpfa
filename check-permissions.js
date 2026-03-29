#!/usr/bin/env node
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { createPrismaClient } = require('./scripts/utils/create-prisma-client');
const prisma = createPrismaClient();

(async () => {
  try {
    await prisma.$connect();
    
    const allPerms = await prisma.permission.findMany();
    console.log('Total permissions:', allPerms.length);
    
    const productsViewPerms = allPerms.filter(p => p.name === 'products:view' || p.name === 'products:create' || p.name === 'products:update' || p.name === 'products:delete');
    console.log('Product-related permissions:', productsViewPerms.length);
    console.log('Names:', productsViewPerms.map(p => p.name));
    
    const providerRole = await prisma.role.findFirst({ where: { name: 'PROVIDER' } });
    
    if (!providerRole) {
      console.log('PROVIDER role NOT FOUND');
      return;
    }
    
    const providerRolePerms = await prisma.rolePermission.findMany({ where: { roleId: providerRole.id } });
    console.log('PROVIDER role has', providerRolePerms.length, 'permissions');
    console.log('Permission names:', (await Promise.all(providerRolePerms.map(rp => prisma.permission.findUnique({ where: { id: rp.permissionId })))).map(p => p.name));
    
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
})();
