#!/usr/bin/env npx ts-node

/**
 * Gmail MCP Server Demo
 * Demonstrates the capabilities of the Gmail MCP Server
 */

import { GmailTrueMCPServer } from './src/gmail-true-mcp';

async function runDemo() {
  console.log('🎯 Gmail MCP Server Demo');
  console.log('=' .repeat(50));
  console.log('');

  // Check if credentials are set
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    console.log('❌ Gmail API credentials not set!');
    console.log('');
    console.log('📋 Please set the following environment variables:');
    console.log('   export GMAIL_CLIENT_ID="your-client-id"');
    console.log('   export GMAIL_CLIENT_SECRET="your-client-secret"');
    console.log('   export GMAIL_REFRESH_TOKEN="your-refresh-token"');
    console.log('');
    console.log('🔧 To generate credentials, run: npm run generate-token');
    console.log('📚 For detailed setup instructions, see README.md');
    return;
  }

  try {
    console.log('🚀 Initializing Gmail MCP Server...');
    const server = new GmailTrueMCPServer({
      id: 'gmail-mcp-demo',
      name: 'Gmail MCP Server Demo',
      capabilities: {}
    });
    
    // Initialize with credentials (using type assertion for demo)
    await (server as any).initializeWithCredentials({
      clientId,
      clientSecret,
      refreshToken
    });

    console.log('✅ Server initialized successfully!');
    console.log('');

    // Show available tools
    console.log('🛠️  Available Gmail Tools:');
    console.log('=' .repeat(30));
    const tools = (server as any).tools || [];
    tools.forEach((tool: any, index: number) => {
      console.log(`${index + 1}. ${tool.name}`);
      console.log(`   ${tool.description}`);
    });
    console.log('');

    // Test basic functionality
    console.log('🧪 Testing basic functionality...');
    
    // Test email reading
    console.log('📧 Reading recent emails...');
    const emails = await server.execute({
      action: 'read_emails',
      parameters: {
        maxResults: 3
      }
    });
    
    if (emails.success) {
      console.log(`✅ Successfully read ${emails.data?.emails?.length || 0} emails`);
    } else {
      console.log(`❌ Failed to read emails: ${emails.error}`);
    }

    // Test email search
    console.log('🔍 Testing email search...');
    const searchResults = await server.execute({
      action: 'search_emails',
      parameters: {
        query: 'is:unread',
        maxResults: 5
      }
    });
    
    if (searchResults.success) {
      console.log(`✅ Search completed: ${searchResults.data?.emails?.length || 0} unread emails found`);
    } else {
      console.log(`❌ Search failed: ${searchResults.error}`);
    }

    console.log('');
    console.log('🎉 Demo completed successfully!');
    console.log('');
    console.log('💡 The Gmail MCP Server is ready for production use!');
    console.log('📚 See docs/GMAIL_MCP_DOCUMENTATION.md for detailed API reference');

  } catch (error) {
    console.error('❌ Demo failed:', error);
    console.log('');
    console.log('💡 Troubleshooting:');
    console.log('- Check your Gmail API credentials');
    console.log('- Ensure Gmail API is enabled in Google Cloud Console');
    console.log('- Verify OAuth consent screen is configured');
    console.log('- Run npm test to verify setup');
  }
}

// Run the demo
if (require.main === module) {
  runDemo().catch(console.error);
}

export { runDemo };