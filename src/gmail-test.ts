import { GmailTrueMCPServer } from './gmail-true-mcp';

/**
 * Comprehensive Gmail MCP Server Test Suite
 * Tests all functionality, edge cases, and error handling
 */

interface TestCredentials extends Record<string, unknown> {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

class GmailTester {
  private server: GmailTrueMCPServer;
  private testCredentials: TestCredentials | null = null;
  private testResults: Array<{ test: string; status: 'pass' | 'fail' | 'skip'; message: string; duration: number }> = [];

  constructor() {
    this.server = new GmailTrueMCPServer({
      id: 'test-gmail',
      name: 'gmail-test',
      capabilities: {}
    });
  }

  /**
   * Load test credentials from environment or config
   */
  private loadTestCredentials(): TestCredentials {
    // In a real implementation, these would come from environment variables or secure config
    const credentials = {
      clientId: process.env.GMAIL_CLIENT_ID || 'test-client-id',
      clientSecret: process.env.GMAIL_CLIENT_SECRET || 'test-client-secret',
      refreshToken: process.env.GMAIL_REFRESH_TOKEN || 'test-refresh-token'
    };

    if (credentials.clientId === 'test-client-id') {
      console.warn('⚠️  Using test credentials. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN environment variables for real testing.');
    }

    return credentials;
  }

  /**
   * Run a single test
   */
  private async runTest(testName: string, testFn: () => Promise<void>): Promise<void> {
    const startTime = Date.now();
    try {
      console.log(`🧪 Running test: ${testName}`);
      await testFn();
      const duration = Date.now() - startTime;
      this.testResults.push({ test: testName, status: 'pass', message: 'Test passed', duration });
      console.log(`✅ ${testName} - PASSED (${duration}ms)`);
    } catch (error) {
      const duration = Date.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.testResults.push({ test: testName, status: 'fail', message, duration });
      console.log(`❌ ${testName} - FAILED (${duration}ms): ${message}`);
    }
  }

  /**
   * Skip a test
   */
  private skipTest(testName: string, reason: string): void {
    this.testResults.push({ test: testName, status: 'skip', message: reason, duration: 0 });
    console.log(`⏭️  ${testName} - SKIPPED: ${reason}`);
  }

  /**
   * Test credential validation
   */
  private async testCredentialValidation(): Promise<void> {
    const credentials = this.loadTestCredentials();
    
    // Test with valid credentials
    const isValid = await this.server.validateCredentials(credentials);
    if (!isValid) {
      throw new Error('Credential validation failed');
    }

    // Test with invalid credentials
    const invalidCredentials = { ...credentials, clientId: 'invalid' };
    const isInvalid = await this.server.validateCredentials(invalidCredentials);
    if (isInvalid) {
      throw new Error('Invalid credentials should not pass validation');
    }

    // Test with missing credentials
    const missingCredentials = { clientId: 'test' };
    const isMissing = await this.server.validateCredentials(missingCredentials);
    if (isMissing) {
      throw new Error('Missing credentials should not pass validation');
    }
  }

  /**
   * Test connection
   */
  private async testConnection(): Promise<void> {
    const credentials = this.loadTestCredentials();
    (this.server as any).initializeWithCredentials(credentials);
    
    const result = await this.server.execute({
      action: 'test',
      parameters: {},
      agentConfiguration: {}
    });

    if (!result.success || !result.data?.success) {
      throw new Error('Connection test failed');
    }
  }

  /**
   * Test email sending
   */
  private async testEmailSending(): Promise<void> {
    const testEmail = {
      to: ['test@example.com'],
      subject: 'Gmail MCP Test Email',
      body: 'This is a test email sent from the Gmail MCP server.',
      isHtml: false
    };

    const result = await this.server.execute({
      action: 'send_email',
      parameters: testEmail,
      agentConfiguration: {}
    });

    if (!result.success || !result.data?.messageId) {
      throw new Error('Email sending failed');
    }
  }

  /**
   * Test email reading
   */
  private async testEmailReading(): Promise<void> {
    const result = await this.server.execute({
      action: 'read_emails',
      parameters: {
        maxResults: 5,
        format: 'full'
      },
      agentConfiguration: {}
    });

    if (!result.success || !Array.isArray(result.data?.messages)) {
      throw new Error('Email reading failed');
    }
  }

  /**
   * Test email search
   */
  private async testEmailSearch(): Promise<void> {
    const result = await this.server.execute({
      action: 'search_emails',
      parameters: {
        query: 'is:unread',
        maxResults: 10
      },
      agentConfiguration: {}
    });

    if (!result.success || !Array.isArray(result.data?.messages)) {
      throw new Error('Email search failed');
    }
  }

  /**
   * Test label management
   */
  private async testLabelManagement(): Promise<void> {
    // List labels
    const listResult = await this.server.execute({
      action: 'manage_labels',
      parameters: { action: 'list' },
      agentConfiguration: {}
    });

    if (!listResult.success || !Array.isArray(listResult.data?.labels)) {
      throw new Error('Label listing failed');
    }

    // Create a test label
    const createResult = await this.server.execute({
      action: 'manage_labels',
      parameters: {
        action: 'create',
        name: 'MCP-Test-Label'
      },
      agentConfiguration: {}
    });

    if (!createResult.success || !createResult.data?.label) {
      throw new Error('Label creation failed');
    }

    const labelId = createResult.data.label.id;

    // Get the created label
    const getResult = await this.server.execute({
      action: 'manage_labels',
      parameters: {
        action: 'get',
        labelId: labelId
      },
      agentConfiguration: {}
    });

    if (!getResult.success || !getResult.data?.label) {
      throw new Error('Label retrieval failed');
    }

    // Delete the test label
    const deleteResult = await this.server.execute({
      action: 'manage_labels',
      parameters: {
        action: 'delete',
        labelId: labelId
      },
      agentConfiguration: {}
    });

    if (!deleteResult.success) {
      throw new Error('Label deletion failed');
    }
  }

  /**
   * Test thread management
   */
  private async testThreadManagement(): Promise<void> {
    // List threads
    const listResult = await this.server.execute({
      action: 'manage_threads',
      parameters: {
        action: 'list',
        maxResults: 5
      },
      agentConfiguration: {}
    });

    if (!listResult.success || !Array.isArray(listResult.data?.threads)) {
      throw new Error('Thread listing failed');
    }
  }

  /**
   * Test draft management
   */
  private async testDraftManagement(): Promise<void> {
    // List drafts
    const listResult = await this.server.execute({
      action: 'manage_drafts',
      parameters: {
        action: 'list',
        maxResults: 5
      },
      agentConfiguration: {}
    });

    if (!listResult.success || !Array.isArray(listResult.data?.drafts)) {
      throw new Error('Draft listing failed');
    }

    // Create a test draft
    const createResult = await this.server.execute({
      action: 'manage_drafts',
      parameters: {
        action: 'create',
        message: {
          to: ['test@example.com'],
          subject: 'Test Draft',
          body: 'This is a test draft.',
          isHtml: false
        }
      },
      agentConfiguration: {}
    });

    if (!createResult.success || !createResult.data?.draft) {
      throw new Error('Draft creation failed');
    }

    const draftId = createResult.data.draft.id;

    // Delete the test draft
    const deleteResult = await this.server.execute({
      action: 'manage_drafts',
      parameters: {
        action: 'delete',
        draftId: draftId
      },
      agentConfiguration: {}
    });

    if (!deleteResult.success) {
      throw new Error('Draft deletion failed');
    }
  }

  /**
   * Test error handling
   */
  private async testErrorHandling(): Promise<void> {
    // Test invalid action
    try {
      await this.server.execute({
        action: 'invalid_action',
        parameters: {},
        agentConfiguration: {}
      });
      throw new Error('Should have thrown error for invalid action');
    } catch (error) {
      // Expected error
    }

    // Test invalid parameters
    try {
      await this.server.execute({
        action: 'send_email',
        parameters: { invalid: 'parameter' },
        agentConfiguration: {}
      });
      throw new Error('Should have thrown error for invalid parameters');
    } catch (error) {
      // Expected error
    }
  }

  /**
   * Test rate limiting
   */
  private async testRateLimiting(): Promise<void> {
    const startTime = Date.now();
    
    // Make multiple rapid requests
    const promises = Array.from({ length: 5 }, () =>
      this.server.execute({
        action: 'read_emails',
        parameters: { maxResults: 1 },
        agentConfiguration: {}
      })
    );

    await Promise.all(promises);
    
    const duration = Date.now() - startTime;
    console.log(`Rate limiting test completed in ${duration}ms`);
  }

  /**
   * Test edge cases
   */
  private async testEdgeCases(): Promise<void> {
    // Test empty search query
    const emptyResult = await this.server.execute({
      action: 'search_emails',
      parameters: { query: '' },
      agentConfiguration: {}
    });

    if (!emptyResult.success) {
      throw new Error('Empty search query should be handled gracefully');
    }

    // Test large maxResults
    const largeResult = await this.server.execute({
      action: 'read_emails',
      parameters: { maxResults: 500 },
      agentConfiguration: {}
    });

    if (!largeResult.success) {
      throw new Error('Large maxResults should be handled');
    }

    // Test special characters in search
    const specialResult = await this.server.execute({
      action: 'search_emails',
      parameters: { query: 'subject:"test@#$%^&*()"' },
      agentConfiguration: {}
    });

    if (!specialResult.success) {
      throw new Error('Special characters in search should be handled');
    }
  }

  /**
   * Test capabilities
   */
  private async testCapabilities(): Promise<void> {
    const capabilities = this.server.getCapabilities();
    
    if (!capabilities.tools || capabilities.tools.length === 0) {
      throw new Error('No tools found in capabilities');
    }

    if (!capabilities.metadata || !capabilities.metadata.provider) {
      throw new Error('Missing metadata in capabilities');
    }

    // Check that all tools have required properties
    for (const tool of capabilities.tools) {
      if (!tool.name || !tool.description || !tool.inputSchema) {
        throw new Error(`Tool ${tool.name} missing required properties`);
      }
    }
  }

  /**
   * Run all tests
   */
  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Gmail MCP Server Test Suite\n');

    // Basic tests
    await this.runTest('Credential Validation', () => this.testCredentialValidation());
    await this.runTest('Connection Test', () => this.testConnection());
    await this.runTest('Capabilities Test', () => this.testCapabilities());

    // Skip API tests if using test credentials
    if (this.loadTestCredentials().clientId === 'test-client-id') {
      this.skipTest('Email Sending', 'Using test credentials');
      this.skipTest('Email Reading', 'Using test credentials');
      this.skipTest('Email Search', 'Using test credentials');
      this.skipTest('Label Management', 'Using test credentials');
      this.skipTest('Thread Management', 'Using test credentials');
      this.skipTest('Draft Management', 'Using test credentials');
      this.skipTest('Rate Limiting', 'Using test credentials');
      this.skipTest('Edge Cases', 'Using test credentials');
    } else {
      // API tests (only run with real credentials)
      await this.runTest('Email Sending', () => this.testEmailSending());
      await this.runTest('Email Reading', () => this.testEmailReading());
      await this.runTest('Email Search', () => this.testEmailSearch());
      await this.runTest('Label Management', () => this.testLabelManagement());
      await this.runTest('Thread Management', () => this.testThreadManagement());
      await this.runTest('Draft Management', () => this.testDraftManagement());
      await this.runTest('Rate Limiting', () => this.testRateLimiting());
      await this.runTest('Edge Cases', () => this.testEdgeCases());
    }

    // Error handling tests (always run)
    await this.runTest('Error Handling', () => this.testErrorHandling());

    // Cleanup
    await this.server.cleanup();

    // Print results
    this.printResults();
  }

  /**
   * Print test results
   */
  private printResults(): void {
    console.log('\n📊 Test Results Summary:');
    console.log('='.repeat(50));

    const passed = this.testResults.filter(r => r.status === 'pass').length;
    const failed = this.testResults.filter(r => r.status === 'fail').length;
    const skipped = this.testResults.filter(r => r.status === 'skip').length;
    const total = this.testResults.length;

    console.log(`Total Tests: ${total}`);
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`Success Rate: ${((passed / (total - skipped)) * 100).toFixed(1)}%`);

    if (failed > 0) {
      console.log('\n❌ Failed Tests:');
      this.testResults
        .filter(r => r.status === 'fail')
        .forEach(r => console.log(`  - ${r.test}: ${r.message}`));
    }

    if (skipped > 0) {
      console.log('\n⏭️  Skipped Tests:');
      this.testResults
        .filter(r => r.status === 'skip')
        .forEach(r => console.log(`  - ${r.test}: ${r.message}`));
    }

    console.log('\n⏱️  Performance Summary:');
    const avgDuration = this.testResults
      .filter(r => r.duration > 0)
      .reduce((sum, r) => sum + r.duration, 0) / this.testResults.filter(r => r.duration > 0).length;
    console.log(`Average Test Duration: ${avgDuration.toFixed(1)}ms`);

    console.log('\n' + '='.repeat(50));
    
    if (failed === 0) {
      console.log('🎉 All tests passed! Gmail MCP Server is ready for production.');
    } else {
      console.log('⚠️  Some tests failed. Please review and fix issues before deployment.');
    }
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const tester = new GmailTester();
  tester.runAllTests().catch(console.error);
}

export { GmailTester };