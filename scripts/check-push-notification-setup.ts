/**
 * Push Notification Setup Checker for iOS Production
 * 
 * This script helps diagnose push notification configuration issues
 * Run with: npx ts-node scripts/check-push-notification-setup.ts
 */

import * as fs from 'fs';
import * as path from 'path';

interface CheckResult {
  check: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  fix?: string;
}

const results: CheckResult[] = [];

// Check 1: Verify app.json exists and has EAS project ID
function checkAppJson() {
  try {
    const appJsonPath = path.join(process.cwd(), 'app.json');
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    
    if (appJson.expo?.extra?.eas?.projectId) {
      results.push({
        check: 'EAS Project ID in app.json',
        status: 'pass',
        message: `Project ID found: ${appJson.expo.extra.eas.projectId}`,
      });
    } else {
      results.push({
        check: 'EAS Project ID in app.json',
        status: 'fail',
        message: 'Project ID not found in app.json',
        fix: 'Add "extra": { "eas": { "projectId": "YOUR_PROJECT_ID" } } to app.json. Get your project ID with: npx eas project:info',
      });
    }
    
    // Check iOS bundle identifier
    if (appJson.expo?.ios?.bundleIdentifier) {
      results.push({
        check: 'iOS Bundle Identifier',
        status: 'pass',
        message: `Bundle ID: ${appJson.expo.ios.bundleIdentifier}`,
      });
    } else {
      results.push({
        check: 'iOS Bundle Identifier',
        status: 'fail',
        message: 'Bundle identifier not found',
        fix: 'Add bundleIdentifier to ios section in app.json',
      });
    }
    
    // Check APNs entitlements
    if (appJson.expo?.ios?.entitlements?.['aps-environment']) {
      results.push({
        check: 'APNs Environment',
        status: 'pass',
        message: `Environment: ${appJson.expo.ios.entitlements['aps-environment']}`,
      });
    } else {
      results.push({
        check: 'APNs Environment',
        status: 'warning',
        message: 'APNs environment not explicitly set',
        fix: 'Add "entitlements": { "aps-environment": "production" } to ios section',
      });
    }
    
    // Check expo-notifications plugin
    const hasNotificationsPlugin = appJson.expo?.plugins?.some((plugin: any) => {
      return Array.isArray(plugin) ? plugin[0] === 'expo-notifications' : plugin === 'expo-notifications';
    });
    
    if (hasNotificationsPlugin) {
      results.push({
        check: 'expo-notifications Plugin',
        status: 'pass',
        message: 'expo-notifications plugin is configured',
      });
    } else {
      results.push({
        check: 'expo-notifications Plugin',
        status: 'fail',
        message: 'expo-notifications plugin not found',
        fix: 'Add ["expo-notifications", { ... }] to plugins array in app.json',
      });
    }
  } catch (error) {
    results.push({
      check: 'app.json',
      status: 'fail',
      message: `Error reading app.json: ${error}`,
    });
  }
}

// Check 2: Verify .env has project ID
function checkEnvFile() {
  try {
    const envPath = path.join(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8');
      const hasProjectId = envContent.includes('EXPO_PUBLIC_PROJECT_ID');
      
      if (hasProjectId) {
        const match = envContent.match(/EXPO_PUBLIC_PROJECT_ID=(.+)/);
        results.push({
          check: 'EXPO_PUBLIC_PROJECT_ID in .env',
          status: 'pass',
          message: `Project ID set: ${match ? match[1] : 'yes'}`,
        });
      } else {
        results.push({
          check: 'EXPO_PUBLIC_PROJECT_ID in .env',
          status: 'fail',
          message: 'EXPO_PUBLIC_PROJECT_ID not found in .env',
          fix: 'Add EXPO_PUBLIC_PROJECT_ID=YOUR_PROJECT_ID to .env file',
        });
      }
    } else {
      results.push({
        check: '.env file',
        status: 'warning',
        message: '.env file not found',
        fix: 'Create .env file with EXPO_PUBLIC_PROJECT_ID',
      });
    }
  } catch (error) {
    results.push({
      check: '.env file',
      status: 'fail',
      message: `Error reading .env: ${error}`,
    });
  }
}

// Check 3: Verify package.json has required dependencies
function checkPackageJson() {
  try {
    const packageJsonPath = path.join(process.cwd(), 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    const requiredDeps = [
      'expo-notifications',
      'expo-device',
      '@supabase/supabase-js',
    ];
    
    const missingDeps = requiredDeps.filter(
      dep => !packageJson.dependencies?.[dep]
    );
    
    if (missingDeps.length === 0) {
      results.push({
        check: 'Required Dependencies',
        status: 'pass',
        message: 'All required packages installed',
      });
    } else {
      results.push({
        check: 'Required Dependencies',
        status: 'fail',
        message: `Missing dependencies: ${missingDeps.join(', ')}`,
        fix: `Run: npm install ${missingDeps.join(' ')}`,
      });
    }
  } catch (error) {
    results.push({
      check: 'package.json',
      status: 'fail',
      message: `Error reading package.json: ${error}`,
    });
  }
}

// Check 4: Verify Supabase schema files exist
function checkSupabaseSchema() {
  const schemaPath = path.join(process.cwd(), 'supabase-push-notifications-schema.sql');
  
  if (fs.existsSync(schemaPath)) {
    results.push({
      check: 'Supabase Schema File',
      status: 'pass',
      message: 'Push notifications schema file found',
    });
  } else {
    results.push({
      check: 'Supabase Schema File',
      status: 'fail',
      message: 'supabase-push-notifications-schema.sql not found',
      fix: 'Create the schema file or check if it was renamed',
    });
  }
}

// Print results
function printResults() {
  console.log('\n🔍 Push Notification Setup Check Results\n');
  console.log('==========================================\n');
  
  const passed = results.filter(r => r.status === 'pass').length;
  const failed = results.filter(r => r.status === 'fail').length;
  const warnings = results.filter(r => r.status === 'warning').length;
  
  results.forEach(result => {
    const icon = result.status === 'pass' ? '✅' : result.status === 'fail' ? '❌' : '⚠️';
    console.log(`${icon} ${result.check}`);
    console.log(`   ${result.message}`);
    if (result.fix) {
      console.log(`   💡 Fix: ${result.fix}`);
    }
    console.log('');
  });
  
  console.log('==========================================\n');
  console.log(`Summary: ${passed} passed, ${failed} failed, ${warnings} warnings\n`);
  
  if (failed > 0) {
    console.log('❌ Configuration incomplete. Please address the failed checks above.\n');
    process.exit(1);
  } else if (warnings > 0) {
    console.log('⚠️  Configuration mostly complete, but some recommendations remain.\n');
  } else {
    console.log('✅ All checks passed! Your push notification setup looks good.\n');
  }
  
  console.log('📚 Next Steps for iOS Production:\n');
  console.log('1. Run: npx eas project:info (to get your project ID)');
  console.log('2. Update app.json with the project ID');
  console.log('3. Run: npx eas credentials (to configure APNs key)');
  console.log('4. Upload APNs key from Apple Developer Portal');
  console.log('5. Build: npx eas build --platform ios --profile production');
  console.log('6. Submit to App Store');
  console.log('\n📖 See IOS_PUSH_NOTIFICATIONS_PRODUCTION_FIX.md for detailed instructions\n');
}

// Run all checks
function runChecks() {
  console.log('Starting push notification setup check...\n');
  
  checkAppJson();
  checkEnvFile();
  checkPackageJson();
  checkSupabaseSchema();
  
  printResults();
}

// Execute
runChecks();
