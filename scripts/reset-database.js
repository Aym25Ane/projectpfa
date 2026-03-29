#!/usr/bin/env node

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { createPrismaClient } = require('./utils/create-prisma-client.js');

const prisma = createPrismaClient();

const tables = [
  'User',
  'Category',
  'ColorVariant',
  'SizeVariant',
  'CustomVariantType',
  'Product',
  'ProductVariant',
  'ProductVariantAssignment',
  'Barcode',
];

const clearTable = async (prisma, tableName) => {
  const tableNameLower = tableName.toLowerCase();
  
  try {
    const model = prisma[tableNameLower];
    const count = await model.count();
    console.log(`Deleting ${count} records from ${tableName}...`);
    
    await model.deleteMany({});
    console.log(`✓ Deleted ${count} records`);
  } catch (e) {
    console.error(`Error clearing ${tableName}:`, e.message);
  }
};

const run = async () => {
  console.log('Resetting database...\n');
  
  try {
    await prisma.$connect();

    for (const table of tables) {
      await clearTable(prisma, table);
    }

    console.log('\n✓ Database reset complete');
  } catch (e) {
    console.error('Reset failed:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
};

run();
