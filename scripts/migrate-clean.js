#!/usr/bin/env node

/**
 * Clear Target Database and Migrate Product Catalog
 * 
 * Clears all tables and migrates fresh product data
 * Handles duplicates gracefully
 */

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

// Source database (original)
const SOURCE_DB_URL = 'postgresql://neondb_owner:npg_7wdEBCVukQ2o@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const createPrismaClient = (url) => {
  const { Pool } = require('pg');
  const { PrismaPg } = require('@prisma/adapter-pg');
  const pool = new Pool({ connectionString: url });
  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({ adapter });
  client._engineConfig.activeDatasource = 'db';
  client._engineConfig.datasources = { db: { url } };
  return client;
};

const sourcePrisma = createPrismaClient(SOURCE_DB_URL);
const targetPrisma = createPrismaClient(process.env.DATABASE_URL);

const log = {
  info: (msg) => console.log(`\x1b[36m[INFO]\x1b[0m ${msg}`),
  success: (msg) => console.log(`\x1b[32m[SUCCESS]\x1b[0m ${msg}`),
  error: (msg) => console.error(`\x1b[31m[ERROR]\x1b[0m ${msg}`),
  warn: (msg) => console.warn(`\x1b[33m[WARN]\x1b[0m ${msg}`),
};

const stats = {
  deleted: {},
  copied: {},
  errors: []
};

const recordDelete = (table, count) => { stats.deleted[table] = (stats.deleted[table] || 0) + count; };
const recordCopy = (table, count) => { stats.copied[table] = (stats.copied[table] || 0) + count; };
const recordError = (table, error) => { stats.errors.push({ table, error: error.message }); log.error(`${table}: ${error.message}`); };

// Clear tables
const clearTable = async (prisma, tableName) => {
  log.info(`Clearing ${tableName}...`);
  
  const modelName = tableName.toLowerCase();
  const records = await prisma[modelName].findMany();
  const count = records.length;
  
  if (count === 0) {
    log.warn(`No records found in ${tableName}`);
    return 0;
  }
  
  try {
    console.log('Deleting from', modelName, '...');
    const result = await prisma[modelName].deleteMany({});
    log.info(`Deleted ${count} records from ${tableName}`);
  } catch (e) {
    console.error('Full error:', e);
    log.error(`Error clearing ${tableName}:`, e.message || 'Unknown error');
  }
  
  return count;
};

// Helper to get existing IDs for duplicate handling
const getExistingIds = async (prisma, tableName, idField = 'id') => {
  const records = await prisma[tableName].findMany();
  return new Set(records.map(r => r[idField]));
};

// Migration functions with duplicate handling
const migrateCategories = async () => {
  log.info('Copying Categories...');
  
  const existingIds = await getExistingIds(targetPrisma, 'Category');
  const categories = await sourcePrisma.category.findMany();
  
  const toInsert = categories.filter(c => !existingIds.has(c.id));
  
  for (const c of toInsert) {
    try {
      await targetPrisma.category.create({ data: { ...c } });
    } catch (e) {
      recordError('Category', e);
    }
  }
  
  recordCopy('Category', toInsert.length);
  log.success(`Copied ${toInsert.length} categories`);
};

const migrateColorVariants = async () => {
  log.info('Copying Color Variants...');
  
  const existingIds = await getExistingIds(targetPrisma, 'ColorVariant');
  const colors = await sourcePrisma.colorVariant.findMany();
  
  const toInsert = colors.filter(c => !existingIds.has(c.id));
  
  for (const c of toInsert) {
    try {
      await targetPrisma.colorVariant.create({ data: { ...c } });
    } catch (e) {
      recordError('ColorVariant', e);
    }
  }
  
  recordCopy('ColorVariant', toInsert.length);
  log.success(`Copied ${toInsert.length} color variants`);
};

const migrateSizeVariants = async () => {
  log.info('Copying Size Variants...');
  
  const existingIds = await getExistingIds(targetPrisma, 'SizeVariant');
  const sizes = await sourcePrisma.sizeVariant.findMany();
  
  const toInsert = sizes.filter(s => !existingIds.has(s.id));
  
  for (const s of toInsert) {
    try {
      await targetPrisma.sizeVariant.create({ data: { ...s } });
    } catch (e) {
      recordError('SizeVariant', e);
    }
  }
  
  recordCopy('SizeVariant', toInsert.length);
  log.success(`Copied ${toInsert.length} size variants`);
};

const migrateCustomVariantTypes = async () => {
  log.info('Copying Custom Variant Types...');
  
  const existingIds = await getExistingIds(targetPrisma, 'CustomVariantType');
  const types = await sourcePrisma.customVariantType.findMany();
  
  const toInsert = types.filter(t => !existingIds.has(t.id));
  
  for (const t of toInsert) {
    try {
      await targetPrisma.customVariantType.create({ data: { ...t } });
    } catch (e) {
      recordError('CustomVariantType', e);
    }
  }
  
  recordCopy('CustomVariantType', toInsert.length);
  log.success(`Copied ${toInsert.length} custom variant types`);
};

const migrateProducts = async () => {
  log.info('Copying Products...');
  
  const existingIds = await getExistingIds(targetPrisma, 'Product');
  const products = await sourcePrisma.product.findMany();
  
  const toInsert = products.filter(p => !existingIds.has(p.id));
  
  for (const p of toInsert) {
    try {
      await targetPrisma.product.create({ data: { ...p } });
    } catch (e) {
      recordError('Product', e);
    }
  }
  
  recordCopy('Product', toInsert.length);
  log.success(`Copied ${toInsert.length} products`);
};

const migrateProductVariants = async () => {
  log.info('Copying Product Variants...');
  
  const existingIds = await getExistingIds(targetPrisma, 'ProductVariant');
  const variants = await sourcePrisma.productVariant.findMany();
  
  const toInsert = variants.filter(v => !existingIds.has(v.id));
  
  for (const v of toInsert) {
    try {
      await targetPrisma.productVariant.create({ data: { ...v } });
    } catch (e) {
      recordError('ProductVariant', e);
    }
  }
  
  recordCopy('ProductVariant', toInsert.length);
  log.success(`Copied ${toInsert.length} product variants`);
};

const migrateProductVariantAssignments = async () => {
  log.info('Copying Product Variant Assignments...');
  
  const existingIds = await getExistingIds(targetPrisma, 'ProductVariantAssignment');
  const assignments = await sourcePrisma.productVariantAssignment.findMany();
  
  const toInsert = assignments.filter(a => !existingIds.has(a.id));
  
  for (const a of toInsert) {
    try {
      await targetPrisma.productVariantAssignment.create({ data: { ...a } });
    } catch (e) {
      recordError('ProductVariantAssignment', e);
    }
  }
  
  recordCopy('ProductVariantAssignment', toInsert.length);
  log.success(`Copied ${toInsert.length} product variant assignments`);
};

const migrateBarcodes = async () => {
  log.info('Copying Barcodes...');
  
  const existingIds = await getExistingIds(targetPrisma, 'Barcode');
  const barcodes = await sourcePrisma.barcode.findMany();
  
  const toInsert = barcodes.filter(b => !existingIds.has(b.id));
  
  for (const b of toInsert) {
    try {
      await targetPrisma.barcode.create({ data: { ...b } });
    } catch (e) {
      recordError('Barcode', e);
    }
  }
  
  recordCopy('Barcode', toInsert.length);
  log.success(`Copied ${toInsert.length} barcodes`);
};

// Verification
const verifyMigration = async () => {
  log.info('\n=== VERIFYING MIGRATION ===\n');
  
  try {
    const [categoryCount, productCount, variantCount, assignmentCount, barcodeCount, userCount] = await Promise.all([
      targetPrisma.category.count(),
      targetPrisma.product.count(),
      targetPrisma.productVariant.count(),
      targetPrisma.productVariantAssignment.count(),
      targetPrisma.barcode.count(),
      targetPrisma.user.count(),
    ]);

    log.info('Record counts in target database:');
    log.info(`  Categories: ${categoryCount}`);
    log.info(`  Products: ${productCount}`);
    log.info(`  Product Variants: ${variantCount}`);
    log.info(`  Variant Assignments: ${assignmentCount}`);
    log.info(`  Barcodes: ${barcodeCount}`);
    log.info(`  Users: ${userCount}`);

    if (productCount > 0) {
      const sampleProduct = await targetPrisma.product.findFirst();
      log.success(`Sample product: ${sampleProduct.code} - ${sampleProduct.name}`);
      
      if (sampleProduct.categoryId) {
        const category = await targetPrisma.category.findUnique({ where: { id: sampleProduct.categoryId } });
        log.success(`Category linked: ${category.name}`);
      }
    }

    log.success('\n=== VERIFICATION COMPLETE ===\n');
  } catch (e) {
    log.error('Verification failed:', e);
  }
};

// Main migration function
const runMigration = async () => {
  log.info('Starting Clean Migration...');
  log.info(`Source DB: ${SOURCE_DB_URL.replace(/:[^:]*@/, ':****@')}`);
  log.info(`Target DB: ${process.env.DATABASE_URL.replace(/:[^:]*@/, ':****@')}`);

  try {
    await sourcePrisma.$connect();
    await targetPrisma.$connect();

    // Skip clearing - database was already TRUNCATED
    log.info('Database already empty, skipping table clearing');

    // Migrate fresh data
    await migrateCategories();
    await migrateColorVariants();
    await migrateSizeVariants();
    await migrateCustomVariantTypes();
    await migrateProducts();
    await migrateProductVariants();
    await migrateProductVariantAssignments();
    await migrateBarcodes();

    // Verify
    await verifyMigration();

    // Print summary
    log.info('\n=== MIGRATION SUMMARY ===');
    log.info('\nRecords Deleted:');
    Object.entries(stats.deleted).forEach(([table, count]) => log.info(`  ${table}: ${count}`));
    
    log.info('\nRecords Copied:');
    Object.entries(stats.copied).forEach(([table, count]) => log.info(`  ${table}: ${count}`));

    if (stats.errors.length > 0) {
      log.error(`\nErrors: ${stats.errors.length}`);
      stats.errors.forEach(({ table, error }, i) => log.error(`${i + 1}. ${table}: ${error}`));
    }

    log.info('\n=== END OF MIGRATION ===');

  } catch (error) {
    log.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await sourcePrisma.$disconnect();
    await targetPrisma.$disconnect();
  }
};

runMigration();
