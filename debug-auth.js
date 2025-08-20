// Debug script to test authentication in production
// Run this with: node debug-auth.js

const fetch = require('node-fetch');

const BASE_URL = process.env.VERCEL_URL 
  ? `https://${process.env.VERCEL_URL}` 
  : 'http://localhost:3000';

console.log('Testing authentication endpoints...');
console.log('Base URL:', BASE_URL);

async function testAuth() {
  try {
    // Test 1: Check if UploadThing route is accessible
    console.log('\n1. Testing UploadThing route accessibility...');
    const uploadthingResponse = await fetch(`${BASE_URL}/api/uploadthing`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      }
    });
    
    console.log('UploadThing route status:', uploadthingResponse.status);
    console.log('UploadThing route headers:', Object.fromEntries(uploadthingResponse.headers.entries()));
    
    if (uploadthingResponse.status === 200) {
      const text = await uploadthingResponse.text();
      console.log('UploadThing response preview:', text.substring(0, 200) + '...');
    }

    // Test 2: Check auth endpoint
    console.log('\n2. Testing auth endpoint...');
    const authResponse = await fetch(`${BASE_URL}/api/auth/session`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      }
    });
    
    console.log('Auth session status:', authResponse.status);
    if (authResponse.status === 200) {
      const authData = await authResponse.json();
      console.log('Auth session data:', authData);
    }

    // Test 3: Try to access a protected route that would trigger auth
    console.log('\n3. Testing protected route access...');
    const protectedResponse = await fetch(`${BASE_URL}/api/uploadthing/core`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      }
    });
    
    console.log('Protected route status:', protectedResponse.status);

  } catch (error) {
    console.error('Debug test error:', error);
  }
}

testAuth();
