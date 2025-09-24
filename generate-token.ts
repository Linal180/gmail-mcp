#!/usr/bin/env npx ts-node

/**
 * Gmail OAuth2 Refresh Token Generator
 * Simple script to generate refresh tokens for Gmail MCP Server
 */

import * as readline from 'readline';
import { google } from 'googleapis';

async function generateRefreshToken() {
  console.log('🔐 Gmail OAuth2 Refresh Token Generator');
  console.log('=' .repeat(50));
  console.log('');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const question = (prompt: string): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  };

  try {
    console.log('📋 Please provide your OAuth2 credentials from Google Cloud Console:');
    console.log('   (You can find these in the downloaded JSON file)');
    console.log('');

    const clientId = await question('Client ID: ');
    const clientSecret = await question('Client Secret: ');
    const redirectUri = 'http://localhost:3000/oauth2callback';

    console.log('');
    console.log('🔗 Generating authorization URL...');

    // Create OAuth2 client
    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    // Generate authorization URL
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/gmail.compose'
      ],
      prompt: 'consent'
    });

    console.log('');
    console.log('🌐 Please visit this URL in your browser:');
    console.log('');
    console.log(authUrl);
    console.log('');
    console.log('📋 Steps:');
    console.log('1. Click the URL above (or copy and paste it)');
    console.log('2. Sign in with your Google account');
    console.log('3. Grant permissions to the app');
    console.log('4. Copy the authorization code from the URL');
    console.log('5. Paste it below');
    console.log('');

    // Get authorization code
    const authCode = await question('Enter the authorization code from the URL: ');

    // Exchange code for tokens
    console.log('');
    console.log('🔄 Exchanging authorization code for tokens...');
    const { tokens } = await oauth2Client.getToken(authCode);

    console.log('');
    console.log('✅ Success! Here are your complete credentials:');
    console.log('');
    console.log('=' .repeat(60));
    console.log('🔑 Gmail MCP Server Credentials:');
    console.log('=' .repeat(60));
    console.log(`export GMAIL_CLIENT_ID="${clientId}"`);
    console.log(`export GMAIL_CLIENT_SECRET="${clientSecret}"`);
    console.log(`export GMAIL_REFRESH_TOKEN="${tokens.refresh_token}"`);
    console.log('=' .repeat(60));

    console.log('');
    console.log('🚀 Quick setup (copy and paste these commands):');
    console.log(`export GMAIL_CLIENT_ID="${clientId}"`);
    console.log(`export GMAIL_CLIENT_SECRET="${clientSecret}"`);
    console.log(`export GMAIL_REFRESH_TOKEN="${tokens.refresh_token}"`);
    console.log('npm test');
    console.log('');

    console.log('🔒 Security Note:');
    console.log('- Keep these credentials secure');
    console.log('- Never commit them to version control');
    console.log('- The refresh token allows access to your Gmail');

  } catch (error) {
    console.error('');
    console.error('❌ Error generating refresh token:', error);
    console.log('');
    console.log('💡 Troubleshooting:');
    console.log('- Make sure you copied the authorization code correctly');
    console.log('- Ensure Gmail API is enabled in Google Cloud Console');
    console.log('- Check that your OAuth consent screen is configured');
    console.log('- Make sure you added your email as a test user');
  } finally {
    rl.close();
  }
}

// Check if googleapis is installed
try {
  require('googleapis');
} catch (error) {
  console.log('📦 Installing required dependency: googleapis');
  console.log('   Run: npm install googleapis');
  console.log('   Then run this script again.');
  process.exit(1);
}

// Run the generator
if (require.main === module) {
  generateRefreshToken().catch(console.error);
}

export { generateRefreshToken };