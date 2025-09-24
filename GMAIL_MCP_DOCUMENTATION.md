# Gmail MCP Server Documentation

## Overview

The Gmail MCP Server provides comprehensive Gmail integration through the Model Context Protocol (MCP). It enables AI agents to interact with Gmail's full API functionality including sending emails, reading messages, managing labels, handling attachments, and more.

## Features

### Core Functionality
- **Email Management**: Send, read, search, and manage emails
- **Label System**: Create, update, delete, and organize labels
- **Thread Management**: Handle email conversations and threads
- **Draft Management**: Create, update, and manage email drafts
- **Attachment Handling**: Download and manage email attachments
- **Advanced Search**: Powerful Gmail search with operators
- **Batch Operations**: Perform actions on multiple emails/threads

### Technical Features
- **OAuth2 Authentication**: Secure Google OAuth2 integration
- **Rate Limiting**: Built-in rate limiting to respect API quotas
- **Error Handling**: Comprehensive error handling with retry logic
- **Token Management**: Automatic access token refresh
- **Batch Processing**: Efficient batch operations for multiple items
- **Comprehensive Logging**: Detailed logging for debugging and monitoring

## Installation & Setup

### Prerequisites
- Node.js 16+ and TypeScript
- Google Cloud Project with Gmail API enabled
- OAuth2 credentials (Client ID, Client Secret, Refresh Token)

### Google Cloud Setup

1. **Create Google Cloud Project**
   ```bash
   # Create a new project in Google Cloud Console
   # Enable Gmail API
   ```

2. **Configure OAuth2 Credentials**
   ```bash
   # Create OAuth2 credentials in Google Cloud Console
   # Download the credentials JSON file
   # Set up OAuth2 consent screen
   ```

3. **Generate Refresh Token**
   ```bash
   # Use Google's OAuth2 playground or implement OAuth2 flow
   # Exchange authorization code for refresh token
   ```

### Environment Variables
```bash
export GMAIL_CLIENT_ID="your-client-id"
export GMAIL_CLIENT_SECRET="your-client-secret"
export GMAIL_REFRESH_TOKEN="your-refresh-token"
```

## API Reference

### Tools

#### 1. send_email
Send emails through Gmail with full HTML/text support and attachments.

**Parameters:**
- `to` (array, required): Recipient email addresses
- `cc` (array, optional): CC recipient email addresses
- `bcc` (array, optional): BCC recipient email addresses
- `subject` (string, required): Email subject line
- `body` (string, required): Email body content
- `isHtml` (boolean, optional): Whether body is HTML (default: false)
- `attachments` (array, optional): Email attachments
- `replyTo` (string, optional): Reply-to email address
- `headers` (object, optional): Custom email headers

**Example:**
```typescript
await server.execute({
  action: 'send_email',
  parameters: {
    to: ['recipient@example.com'],
    subject: 'Test Email',
    body: '<h1>Hello World</h1><p>This is a test email.</p>',
    isHtml: true,
    attachments: [{
      filename: 'document.pdf',
      content: 'base64-encoded-content',
      mimeType: 'application/pdf'
    }]
  }
});
```

#### 2. read_emails
Read and retrieve emails with advanced filtering and pagination.

**Parameters:**
- `query` (string, optional): Gmail search query
- `maxResults` (integer, optional): Maximum emails to return (1-500, default: 10)
- `pageToken` (string, optional): Pagination token
- `includeSpamTrash` (boolean, optional): Include spam/trash (default: false)
- `labelIds` (array, optional): Filter by label IDs
- `format` (string, optional): Email format - 'full', 'metadata', 'minimal', 'raw' (default: 'full')

**Example:**
```typescript
await server.execute({
  action: 'read_emails',
  parameters: {
    query: 'is:unread from:important@example.com',
    maxResults: 20,
    format: 'full'
  }
});
```

#### 3. get_email
Get detailed information about a specific email.

**Parameters:**
- `messageId` (string, required): Gmail message ID
- `format` (string, optional): Email format (default: 'full')

**Example:**
```typescript
await server.execute({
  action: 'get_email',
  parameters: {
    messageId: '18c2f4a5b6c7d8e9f0',
    format: 'full'
  }
});
```

#### 4. search_emails
Advanced email search with Gmail's search operators.

**Parameters:**
- `query` (string, required): Gmail search query
- `maxResults` (integer, optional): Maximum results (1-500, default: 10)
- `pageToken` (string, optional): Pagination token
- `includeSpamTrash` (boolean, optional): Include spam/trash (default: false)

**Search Operators:**
- `from:email@example.com` - Emails from specific sender
- `to:email@example.com` - Emails to specific recipient
- `subject:keyword` - Emails with keyword in subject
- `is:unread` - Unread emails
- `is:read` - Read emails
- `has:attachment` - Emails with attachments
- `after:2024/1/1` - Emails after date
- `before:2024/12/31` - Emails before date
- `label:important` - Emails with specific label

**Example:**
```typescript
await server.execute({
  action: 'search_emails',
  parameters: {
    query: 'from:boss@company.com subject:urgent after:2024/1/1',
    maxResults: 50
  }
});
```

#### 5. manage_labels
Create, update, delete, and manage Gmail labels.

**Parameters:**
- `action` (string, required): Action to perform - 'create', 'update', 'delete', 'list', 'get'
- `labelId` (string, optional): Label ID (for update, delete, get)
- `name` (string, optional): Label name (for create, update)
- `messageListVisibility` (string, optional): 'show' or 'hide'
- `labelListVisibility` (string, optional): 'labelShow' or 'labelHide'

**Example:**
```typescript
// Create label
await server.execute({
  action: 'manage_labels',
  parameters: {
    action: 'create',
    name: 'Important Projects',
    messageListVisibility: 'show',
    labelListVisibility: 'labelShow'
  }
});

// List all labels
await server.execute({
  action: 'manage_labels',
  parameters: { action: 'list' }
});
```

#### 6. manage_threads
Manage email threads (conversations).

**Parameters:**
- `action` (string, required): Action - 'get', 'list', 'modify'
- `threadId` (string, optional): Thread ID (for get, modify)
- `query` (string, optional): Search query (for list)
- `maxResults` (integer, optional): Maximum threads (1-500, default: 10)
- `addLabelIds` (array, optional): Label IDs to add
- `removeLabelIds` (array, optional): Label IDs to remove

**Example:**
```typescript
// List threads
await server.execute({
  action: 'manage_threads',
  parameters: {
    action: 'list',
    query: 'is:unread',
    maxResults: 20
  }
});

// Modify thread labels
await server.execute({
  action: 'manage_threads',
  parameters: {
    action: 'modify',
    threadId: 'thread-id-here',
    addLabelIds: ['IMPORTANT'],
    removeLabelIds: ['INBOX']
  }
});
```

#### 7. manage_drafts
Create, update, delete, and manage email drafts.

**Parameters:**
- `action` (string, required): Action - 'create', 'update', 'delete', 'get', 'list', 'send'
- `draftId` (string, optional): Draft ID (for update, delete, get, send)
- `message` (object, optional): Email message (for create, update)
- `maxResults` (integer, optional): Maximum drafts (1-500, default: 10)

**Example:**
```typescript
// Create draft
await server.execute({
  action: 'manage_drafts',
  parameters: {
    action: 'create',
    message: {
      to: ['colleague@example.com'],
      subject: 'Meeting Notes',
      body: 'Here are the meeting notes from today...',
      isHtml: false
    }
  }
});

// Send draft
await server.execute({
  action: 'manage_drafts',
  parameters: {
    action: 'send',
    draftId: 'draft-id-here'
  }
});
```

#### 8. manage_attachments
Download and manage email attachments.

**Parameters:**
- `action` (string, required): Action - 'download', 'get_info'
- `messageId` (string, required): Email message ID
- `attachmentId` (string, required): Attachment ID

**Example:**
```typescript
// Get attachment info
await server.execute({
  action: 'manage_attachments',
  parameters: {
    action: 'get_info',
    messageId: 'message-id-here',
    attachmentId: 'attachment-id-here'
  }
});

// Download attachment
await server.execute({
  action: 'manage_attachments',
  parameters: {
    action: 'download',
    messageId: 'message-id-here',
    attachmentId: 'attachment-id-here'
  }
});
```

#### 9. email_actions
Perform actions on emails like marking as read/unread, starring, archiving, etc.

**Parameters:**
- `action` (string, required): Action - 'mark_read', 'mark_unread', 'star', 'unstar', 'archive', 'unarchive', 'delete', 'trash', 'untrash'
- `messageIds` (array, optional): Message IDs to act on
- `threadIds` (array, optional): Thread IDs to act on

**Example:**
```typescript
// Mark emails as read
await server.execute({
  action: 'email_actions',
  parameters: {
    action: 'mark_read',
    messageIds: ['msg1', 'msg2', 'msg3']
  }
});

// Archive thread
await server.execute({
  action: 'email_actions',
  parameters: {
    action: 'archive',
    threadIds: ['thread-id-here']
  }
});
```

#### 10. test
Test Gmail API connection and authentication.

**Parameters:** None

**Example:**
```typescript
await server.execute({
  action: 'test',
  parameters: {}
});
```

## Error Handling

The Gmail MCP Server includes comprehensive error handling:

### Authentication Errors
- **401 Unauthorized**: Invalid or expired access token
- **403 Forbidden**: Insufficient permissions or quota exceeded
- **Automatic Retry**: Token refresh and request retry

### Rate Limiting
- **429 Too Many Requests**: Automatic backoff and retry
- **Built-in Delays**: 100ms between requests by default
- **Configurable Limits**: Adjustable rate limiting

### Network Errors
- **Connection Timeouts**: Automatic retry with exponential backoff
- **Network Failures**: Graceful error handling and logging

### API Errors
- **Invalid Parameters**: Detailed validation error messages
- **Missing Credentials**: Clear error messages for setup issues
- **Quota Exceeded**: Informative error messages with suggestions

## Best Practices

### 1. Authentication
```typescript
// Always validate credentials before use
const isValid = await server.validateCredentials(credentials);
if (!isValid) {
  throw new Error('Invalid Gmail credentials');
}
```

### 2. Rate Limiting
```typescript
// The server handles rate limiting automatically
// But you can monitor usage:
const result = await server.execute({
  action: 'read_emails',
  parameters: { maxResults: 100 }
});
```

### 3. Error Handling
```typescript
try {
  const result = await server.execute({
    action: 'send_email',
    parameters: emailParams
  });
} catch (error) {
  console.error('Email sending failed:', error.message);
  // Handle error appropriately
}
```

### 4. Batch Operations
```typescript
// Use batch operations for multiple items
await server.execute({
  action: 'email_actions',
  parameters: {
    action: 'mark_read',
    messageIds: ['msg1', 'msg2', 'msg3', 'msg4', 'msg5']
  }
});
```

### 5. Search Optimization
```typescript
// Use specific search queries for better performance
const result = await server.execute({
  action: 'search_emails',
  parameters: {
    query: 'from:important@example.com is:unread after:2024/1/1',
    maxResults: 50
  }
});
```

## Testing

### Running Tests
```bash
# Install dependencies
npm install

# Run the test suite
npx ts-node gmail-test.ts

# Run with real credentials
GMAIL_CLIENT_ID=your-id GMAIL_CLIENT_SECRET=your-secret GMAIL_REFRESH_TOKEN=your-token npx ts-node gmail-test.ts
```

### Test Coverage
The test suite covers:
- ✅ Credential validation
- ✅ Connection testing
- ✅ Email sending and reading
- ✅ Search functionality
- ✅ Label management
- ✅ Thread management
- ✅ Draft management
- ✅ Attachment handling
- ✅ Error handling
- ✅ Rate limiting
- ✅ Edge cases
- ✅ Performance testing

## Security Considerations

### 1. Credential Storage
- Store OAuth2 credentials securely
- Use environment variables or secure key management
- Never commit credentials to version control

### 2. Token Management
- Access tokens are automatically refreshed
- Tokens are stored in memory only
- No persistent token storage

### 3. API Permissions
- Use minimal required permissions
- Regularly review OAuth2 consent screen
- Monitor API usage and quotas

### 4. Data Privacy
- Emails are processed through Google's secure API
- No local storage of email content
- Respect user privacy and data protection laws

## Performance Optimization

### 1. Batch Operations
```typescript
// Process multiple emails efficiently
const messageIds = ['msg1', 'msg2', 'msg3'];
await server.execute({
  action: 'email_actions',
  parameters: {
    action: 'mark_read',
    messageIds: messageIds
  }
});
```

### 2. Pagination
```typescript
// Use pagination for large result sets
let pageToken = undefined;
do {
  const result = await server.execute({
    action: 'read_emails',
    parameters: {
      maxResults: 100,
      pageToken: pageToken
    }
  });
  pageToken = result.data.nextPageToken;
  // Process results
} while (pageToken);
```

### 3. Selective Format
```typescript
// Use minimal format for metadata-only operations
const result = await server.execute({
  action: 'read_emails',
  parameters: {
    format: 'metadata', // Faster than 'full'
    maxResults: 100
  }
});
```

## Troubleshooting

### Common Issues

#### 1. Authentication Failed
```
Error: Token refresh failed: invalid_grant
```
**Solution**: Regenerate refresh token or check OAuth2 configuration

#### 2. Rate Limit Exceeded
```
Error: Gmail API error (429): Rate limit exceeded
```
**Solution**: Server automatically handles this with backoff, but you can reduce request frequency

#### 3. Invalid Parameters
```
Error: Gmail API error (400): Invalid query
```
**Solution**: Check search query syntax and parameter validation

#### 4. Permission Denied
```
Error: Gmail API error (403): Insufficient permissions
```
**Solution**: Check OAuth2 scopes and user consent

### Debug Mode
```typescript
// Enable detailed logging
process.env.DEBUG = 'gmail-mcp:*';
```

### Monitoring
```typescript
// Monitor API usage
const result = await server.execute({
  action: 'test',
  parameters: {}
});
console.log('API Status:', result.data);
```

## Integration Examples

### 1. Email Automation
```typescript
// Automated email processing
const unreadEmails = await server.execute({
  action: 'read_emails',
  parameters: {
    query: 'is:unread',
    maxResults: 50
  }
});

for (const email of unreadEmails.data.messages) {
  // Process each email
  await server.execute({
    action: 'email_actions',
    parameters: {
      action: 'mark_read',
      messageIds: [email.id]
    }
  });
}
```

### 2. Email Classification
```typescript
// Classify emails with labels
const emails = await server.execute({
  action: 'search_emails',
  parameters: {
    query: 'from:newsletter@example.com',
    maxResults: 100
  }
});

// Add newsletter label
await server.execute({
  action: 'email_actions',
  parameters: {
    action: 'add_label',
    messageIds: emails.data.messages.map(m => m.id),
    labelIds: ['NEWSLETTER']
  }
});
```

### 3. Draft Management
```typescript
// Create and manage drafts
const draft = await server.execute({
  action: 'manage_drafts',
  parameters: {
    action: 'create',
    message: {
      to: ['colleague@example.com'],
      subject: 'Weekly Report',
      body: 'Here is the weekly report...',
      isHtml: false
    }
  }
});

// Later, send the draft
await server.execute({
  action: 'manage_drafts',
  parameters: {
    action: 'send',
    draftId: draft.data.draft.id
  }
});
```

## Support

For issues, questions, or contributions:
1. Check the troubleshooting section
2. Review the test suite for examples
3. Check Gmail API documentation
4. Verify OAuth2 configuration

## License

This Gmail MCP Server is provided as-is for integration with the Model Context Protocol framework.