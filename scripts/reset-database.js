const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function resetDatabase() {
  console.log('🔄 Starting Database Reset')
  console.log('=========================')
  
  try {
    // Get current counts before deletion
    const counts = await Promise.all([
      prisma.deliveryFee.count(),
      prisma.user.count(),
      prisma.warehouse.count(),
      prisma.product.count(),
      prisma.order.count(),
      prisma.return.count(),
    ])
    
    console.log('\n📊 Current Database Status:')
    console.log(`- Delivery Fees: ${counts[0]}`)
    console.log(`- Users: ${counts[1]}`)
    console.log(`- Warehouses: ${counts[2]}`)
    console.log(`- Products: ${counts[3]}`)
    console.log(`- Orders: ${counts[4]}`)
    console.log(`- Returns: ${counts[5]}`)
    
    console.log('\n⚠️  Starting data deletion in 3 seconds...')
    await new Promise(resolve => setTimeout(resolve, 3000))
    
    // Delete data in correct order to respect foreign key constraints
    console.log('\n🗑️  Deleting data...')
    
    // Delete dependent records first
    await prisma.orderItem.deleteMany()
    console.log('✅ Deleted all order items')
    
    await prisma.returnItem.deleteMany()
    console.log('✅ Deleted all return items')
    
    await prisma.return.deleteMany()
    console.log('✅ Deleted all returns')
    
    await prisma.order.deleteMany()
    console.log('✅ Deleted all orders')
    
    await prisma.productVariant.deleteMany()
    console.log('✅ Deleted all product variants')
    
    await prisma.product.deleteMany()
    console.log('✅ Deleted all products')
    
    await prisma.stockMovement.deleteMany()
    console.log('✅ Deleted all stock movements')
    
    await prisma.deliveryFee.deleteMany()
    console.log('✅ Deleted all delivery fees')
    
    // Delete authentication related data
    await prisma.account.deleteMany()
    console.log('✅ Deleted all accounts')
    
    await prisma.session.deleteMany()
    console.log('✅ Deleted all sessions')
    
    await prisma.verificationToken.deleteMany()
    console.log('✅ Deleted all verification tokens')
    
    await prisma.passwordResetToken.deleteMany()
    console.log('✅ Deleted all password reset tokens')
    
    await prisma.twoFactorToken.deleteMany()
    console.log('✅ Deleted all two-factor tokens')
    
    await prisma.twoFactorConfirmation.deleteMany()
    console.log('✅ Deleted all two-factor confirmations')
    
    // Delete user related data
    await prisma.userRole.deleteMany()
    console.log('✅ Deleted all user roles')
    
    await prisma.role.deleteMany()
    console.log('✅ Deleted all roles')
    
    await prisma.user.deleteMany()
    console.log('✅ Deleted all users')
    
    await prisma.warehouse.deleteMany()
    console.log('✅ Deleted all warehouses')
    
    // Verify deletion
    const finalCounts = await Promise.all([
      prisma.deliveryFee.count(),
      prisma.user.count(),
      prisma.warehouse.count(),
      prisma.product.count(),
      prisma.order.count(),
      prisma.return.count(),
    ])
    
    console.log('\n📊 Final Database Status:')
    console.log(`- Delivery Fees: ${finalCounts[0]}`)
    console.log(`- Users: ${finalCounts[1]}`)
    console.log(`- Warehouses: ${finalCounts[2]}`)
    console.log(`- Products: ${finalCounts[3]}`)
    console.log(`- Orders: ${finalCounts[4]}`)
    console.log(`- Returns: ${finalCounts[5]}`)
    
    console.log('\n✨ Database reset completed successfully!')
    console.log('🔄 You may want to run: npm run db:seed (if you have seed data)')
    
  } catch (error) {
    console.error('❌ Error resetting database:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Run the reset
resetDatabase()
  .catch((error) => {
    console.error('Failed to reset database:', error)
    process.exit(1)
  })
