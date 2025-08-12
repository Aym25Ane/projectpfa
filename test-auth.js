// Test script to verify the sign-in API
const testSignIn = async (email, password) => {
  try {
    const response = await fetch('http://localhost:3000/api/auth/sign-in', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();
    
    console.log(`\n🧪 Testing: ${email}`);
    console.log(`📊 Status: ${response.status}`);
    console.log(`📄 Response:`, JSON.stringify(data, null, 2));
    
    return { status: response.status, data };
  } catch (error) {
    console.error(`❌ Error testing ${email}:`, error);
    return { error };
  }
};

// Test function
const runTests = async () => {
  console.log('🚀 Testing Authentication API...\n');

  // Test valid admin credentials
  await testSignIn('admin@example.com', 'password123');

  // Test valid seller credentials  
  await testSignIn('seller@example.com', 'password123');

  // Test valid affiliate credentials
  await testSignIn('affiliate@example.com', 'password123');

  // Test invalid credentials
  await testSignIn('admin@example.com', 'wrongpassword');

  // Test non-existent user
  await testSignIn('nonexistent@example.com', 'password123');

  console.log('\n✅ Authentication tests completed!');
};

// Run tests if this file is executed directly
if (typeof window === 'undefined') {
  runTests().catch(console.error);
}

module.exports = { testSignIn };
