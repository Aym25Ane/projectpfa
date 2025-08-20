#!/usr/bin/env node

/**
 * UploadThing Production Debug Script
 * 
 * This script helps debug the "XHR failed 400" error in production
 * by checking authentication, environment variables, and API connectivity.
 */

const https = require('https');
const fs = require('fs');

console.log('🔍 UploadThing Production Debug Script');
console.log('=====================================\n');

// 1. Check Environment Variables
console.log('1. Environment Variables Check:');
console.log('--------------------------------');
const requiredEnvVars = [
  'UPLOADTHING_TOKEN',
  'AUTH_SECRET',
  'NEXTAUTH_SECRET',
  'NEXTAUTH_URL',
  'NODE_ENV'
];

requiredEnvVars.forEach(envVar => {
  const value = process.env[envVar];
  if (value) {
    console.log(`✅ ${envVar}: ${envVar.includes('TOKEN') || envVar.includes('SECRET') ? '[REDACTED]' : value}`);
    if (envVar.includes('TOKEN') || envVar.includes('SECRET')) {
      console.log(`   Length: ${value.length} characters`);
    }
  } else {
    console.log(`❌ ${envVar}: NOT SET`);
  }
});
console.log();

// 2. Check UploadThing Token Format
console.log('2. UploadThing Token Validation:');
console.log('--------------------------------');
const token = process.env.UPLOADTHING_TOKEN;
if (token) {
  const isValidFormat = token.startsWith('sk_live_') || token.startsWith('sk_test_');
  console.log(`Token format: ${isValidFormat ? '✅ Valid' : '❌ Invalid'}`);
  console.log(`Token type: ${token.startsWith('sk_live_') ? 'Production' : token.startsWith('sk_test_') ? 'Development' : 'Unknown'}`);
  console.log(`Token length: ${token.length} characters`);
} else {
  console.log('❌ No UploadThing token found');
}
console.log();

// 3. Check File Structure
console.log('3. File Structure Check:');
console.log('------------------------');
const filesToCheck = [
  'src/app/api/uploadthing/route.ts',
  'src/app/api/uploadthing/core.ts',
  'src/utils/uploadthing.ts',
  'src/middleware.ts',
  'src/auth.ts'
];

filesToCheck.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - NOT FOUND`);
  }
});
console.log();

// 4. Test UploadThing API Connection
console.log('4. UploadThing API Connection Test:');
console.log('-----------------------------------');

function testUploadThingAPI() {
  return new Promise((resolve) => {
    const options = {
      hostname: 'api.uploadthing.com',
      port: 443,
      path: '/v6/serverCallback',
      method: 'GET',
      timeout: 5000
    };

    const req = https.request(options, (res) => {
      console.log(`✅ UploadThing API reachable (Status: ${res.statusCode})`);
      resolve(true);
    });

    req.on('error', (error) => {
      console.log(`❌ UploadThing API unreachable: ${error.message}`);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('❌ UploadThing API timeout');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

// 5. Check package.json dependencies
console.log('5. Package Dependencies Check:');
console.log('------------------------------');
try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const uploadthingDeps = Object.entries({
    ...packageJson.dependencies || {},
    ...packageJson.devDependencies || {}
  }).filter(([name]) => name.includes('uploadthing'));

  if (uploadthingDeps.length > 0) {
    uploadthingDeps.forEach(([name, version]) => {
      console.log(`✅ ${name}: ${version}`);
    });
  } else {
    console.log('❌ No UploadThing dependencies found');
  }
} catch (error) {
  console.log('❌ Could not read package.json');
}
console.log();

// Main execution
async function main() {
  await testUploadThingAPI();
  
  console.log('\n📋 Debug Summary:');
  console.log('=================');
  console.log('1. If UPLOADTHING_TOKEN is missing or invalid, regenerate it from uploadthing.com');
  console.log('2. Ensure AUTH_SECRET or NEXTAUTH_SECRET is set for production');
  console.log('3. Check that middleware.ts properly excludes /api/ routes');
  console.log('4. Verify that your production deployment has the correct environment variables');
  console.log('5. Test authentication by checking the NextAuth session in production');
  
  console.log('\n🔧 Next Steps:');
  console.log('==============');
  console.log('1. Deploy with updated authentication handling');
  console.log('2. Check production logs for authentication errors');
  console.log('3. Test upload functionality with proper error logging');
  console.log('4. If issue persists, check CORS and request headers in production');
}

main().catch(console.error);
