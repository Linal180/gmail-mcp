import { TrueJSONBase } from './true-json-base';
import { MCPServerConfig, MCPExecutionContext, MCPExecutionResult } from './server-manager';

interface GmailCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  accessToken?: string;
  redirectUri?: string;
}

interface GmailMessage {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  payload: {
    partId: string;
    mimeType: string;
    filename: string;
    headers: Array<{ name: string; value: string }>;
    body: {
      attachmentId?: string;
      size: number;
      data?: string;
    };
    parts?: GmailMessage['payload'][];
  };
  sizeEstimate: number;
  historyId: string;
  internalDate: string;
}

interface GmailThread {
  id: string;
  snippet: string;
  historyId: string;
  messages: GmailMessage[];
}

interface GmailLabel {
  id: string;
  name: string;
  messageListVisibility: string;
  labelListVisibility: string;
  type: string;
  messagesTotal: number;
  messagesUnread: number;
  threadsTotal: number;
  threadsUnread: number;
}

/**
 * True MCP-Compliant Gmail Server
 * Implements the official MCP protocol using the Gmail API
 * Provides comprehensive Gmail functionality including email management, 
 * search, labels, threads, and attachments
 * 
 * Features:
 * - Send, read, and manage emails
 * - Advanced search capabilities
 * - Label and folder management
 * - Thread management
 * - Attachment handling
 * - Draft management
 * - OAuth2 authentication
 * - Rate limiting and error handling
 * - Comprehensive logging
 */
export class GmailTrueMCPServer extends TrueJSONBase {
  private credentials: GmailCredentials | null = null;
  private accessToken: string = '';
  private tokenExpiry: number = 0;
  private readonly baseUrl = 'https://gmail.googleapis.com/gmail/v1';
  private readonly oauthUrl = 'https://oauth2.googleapis.com/token';
  
  // Rate limiting
  private readonly rateLimitDelay = 100; // ms between requests
  private lastRequestTime = 0;
  
  // Error handling
  private readonly maxRetries = 3;
  private readonly retryDelay = 1000; // ms

  constructor(config: MCPServerConfig) {
    super(config);
    this.registerTools();
  }

  /**
   * Initialize Gmail client with OAuth2 credentials
   */
  protected async initializeWithCredentials(credentials: Record<string, unknown>): Promise<void> {
    const creds = credentials as unknown as GmailCredentials;
    
    if (!creds.clientId || !creds.clientSecret || !creds.refreshToken) {
      throw new Error('Gmail OAuth2 credentials (clientId, clientSecret, refreshToken) are required');
    }

    this.credentials = creds;
    
    // Get initial access token
    await this.refreshAccessToken();
  }

  /**
   * Register all Gmail tools
   */
  protected registerTools(): void {
    // Send Email Tool
    this.registerTool({
      name: 'send_email',
      description: 'Send an email through Gmail. Supports HTML and plain text content, attachments, CC/BCC recipients, and custom headers. Perfect for automated email sending, notifications, and communication workflows.',
      inputSchema: {
        type: "object",
        properties: {
          to: {
            type: "array",
            items: { type: "string" },
            description: "Recipient email addresses"
          },
          cc: {
            type: "array",
            items: { type: "string" },
            description: "CC recipient email addresses"
          },
          bcc: {
            type: "array",
            items: { type: "string" },
            description: "BCC recipient email addresses"
          },
          subject: {
            type: "string",
            description: "Email subject line"
          },
          body: {
            type: "string",
            description: "Email body content (HTML or plain text)"
          },
          isHtml: {
            type: "boolean",
            default: false,
            description: "Whether the body content is HTML"
          },
          attachments: {
            type: "array",
            items: {
              type: "object",
              properties: {
                filename: { type: "string", description: "Attachment filename" },
                content: { type: "string", description: "Base64 encoded file content" },
                mimeType: { type: "string", description: "MIME type of the file" }
              },
              required: ["filename", "content", "mimeType"]
            },
            description: "Email attachments"
          },
          replyTo: {
            type: "string",
            description: "Reply-to email address"
          },
          headers: {
            type: "object",
            additionalProperties: { type: "string" },
            description: "Custom email headers"
          }
        },
        required: ["to", "subject", "body"],
        additionalProperties: false
      },
      handler: async (params) => this.sendEmail(params)
    });

    // Read Emails Tool
    this.registerTool({
      name: 'read_emails',
      description: 'Read and retrieve emails from Gmail. Supports advanced search queries, pagination, label filtering, and detailed email content extraction. Perfect for email monitoring, analysis, and automated processing.',
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Gmail search query (e.g., 'from:example@gmail.com', 'subject:urgent', 'is:unread')"
          },
          maxResults: {
            type: "integer",
            minimum: 1,
            maximum: 500,
            default: 10,
            description: "Maximum number of emails to return"
          },
          pageToken: {
            type: "string",
            description: "Token for pagination (from previous response)"
          },
          includeSpamTrash: {
            type: "boolean",
            default: false,
            description: "Include emails from spam and trash"
          },
          labelIds: {
            type: "array",
            items: { type: "string" },
            description: "Filter by specific label IDs"
          },
          format: {
            type: "string",
            enum: ["full", "metadata", "minimal", "raw"],
            default: "full",
            description: "Email format: full (complete), metadata (headers only), minimal (IDs only), raw (RFC 2822)"
          }
        },
        additionalProperties: false
      },
      handler: async (params) => this.readEmails(params)
    });

    // Get Email Details Tool
    this.registerTool({
      name: 'get_email',
      description: 'Get detailed information about a specific email by ID. Returns complete email content, headers, attachments, and metadata. Essential for processing individual emails or extracting specific information.',
      inputSchema: {
        type: "object",
        properties: {
          messageId: {
            type: "string",
            description: "Gmail message ID"
          },
          format: {
            type: "string",
            enum: ["full", "metadata", "minimal", "raw"],
            default: "full",
            description: "Email format"
          }
        },
        required: ["messageId"],
        additionalProperties: false
      },
      handler: async (params) => this.getEmail(params)
    });

    // Search Emails Tool
    this.registerTool({
      name: 'search_emails',
      description: 'Advanced email search with Gmail\'s powerful search operators. Find emails by sender, subject, date, labels, attachments, and more. Supports complex queries and filtering.',
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Gmail search query with operators (e.g., 'from:john@example.com subject:meeting after:2024/1/1')"
          },
          maxResults: {
            type: "integer",
            minimum: 1,
            maximum: 500,
            default: 10,
            description: "Maximum results to return"
          },
          pageToken: {
            type: "string",
            description: "Pagination token"
          },
          includeSpamTrash: {
            type: "boolean",
            default: false,
            description: "Include spam and trash"
          }
        },
        required: ["query"],
        additionalProperties: false
      },
      handler: async (params) => this.searchEmails(params)
    });

    // Manage Labels Tool
    this.registerTool({
      name: 'manage_labels',
      description: 'Create, update, delete, and manage Gmail labels. Labels help organize emails into categories, folders, and custom classifications. Essential for email organization and automation.',
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["create", "update", "delete", "list", "get"],
            description: "Label action to perform"
          },
          labelId: {
            type: "string",
            description: "Label ID (for update, delete, get actions)"
          },
          name: {
            type: "string",
            description: "Label name (for create, update actions)"
          },
          messageListVisibility: {
            type: "string",
            enum: ["show", "hide"],
            description: "Visibility in message list"
          },
          labelListVisibility: {
            type: "string",
            enum: ["labelShow", "labelHide"],
            description: "Visibility in label list"
          }
        },
        required: ["action"],
        additionalProperties: false
      },
      handler: async (params) => this.manageLabels(params)
    });

    // Manage Threads Tool
    this.registerTool({
      name: 'manage_threads',
      description: 'Manage email threads (conversations). Get thread details, modify thread labels, and handle thread-based operations. Threads group related emails together.',
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["get", "list", "modify"],
            description: "Thread action to perform"
          },
          threadId: {
            type: "string",
            description: "Thread ID (for get, modify actions)"
          },
          query: {
            type: "string",
            description: "Search query for listing threads"
          },
          maxResults: {
            type: "integer",
            minimum: 1,
            maximum: 500,
            default: 10,
            description: "Maximum threads to return"
          },
          addLabelIds: {
            type: "array",
            items: { type: "string" },
            description: "Label IDs to add to thread"
          },
          removeLabelIds: {
            type: "array",
            items: { type: "string" },
            description: "Label IDs to remove from thread"
          }
        },
        required: ["action"],
        additionalProperties: false
      },
      handler: async (params) => this.manageThreads(params)
    });

    // Draft Management Tool
    this.registerTool({
      name: 'manage_drafts',
      description: 'Create, update, delete, and manage email drafts. Drafts allow saving email compositions for later sending or editing. Perfect for email templates and delayed sending.',
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["create", "update", "delete", "get", "list", "send"],
            description: "Draft action to perform"
          },
          draftId: {
            type: "string",
            description: "Draft ID (for update, delete, get, send actions)"
          },
          message: {
            type: "object",
            description: "Email message for draft (same structure as send_email)",
            properties: {
              to: { type: "array", items: { type: "string" } },
              cc: { type: "array", items: { type: "string" } },
              bcc: { type: "array", items: { type: "string" } },
              subject: { type: "string" },
              body: { type: "string" },
              isHtml: { type: "boolean" },
              attachments: { type: "array" }
            }
          },
          maxResults: {
            type: "integer",
            minimum: 1,
            maximum: 500,
            default: 10,
            description: "Maximum drafts to return"
          }
        },
        required: ["action"],
        additionalProperties: false
      },
      handler: async (params) => this.manageDrafts(params)
    });

    // Attachment Management Tool
    this.registerTool({
      name: 'manage_attachments',
      description: 'Download and manage email attachments. Extract attachments from emails, get attachment metadata, and handle file downloads. Essential for processing email attachments.',
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["download", "get_info"],
            description: "Attachment action to perform"
          },
          messageId: {
            type: "string",
            description: "Email message ID containing the attachment"
          },
          attachmentId: {
            type: "string",
            description: "Attachment ID to download or get info for"
          }
        },
        required: ["action", "messageId", "attachmentId"],
        additionalProperties: false
      },
      handler: async (params) => this.manageAttachments(params)
    });

    // Email Actions Tool
    this.registerTool({
      name: 'email_actions',
      description: 'Perform actions on emails like marking as read/unread, starring, archiving, deleting, and moving to trash. Essential for email management and automation workflows.',
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["mark_read", "mark_unread", "star", "unstar", "archive", "unarchive", "delete", "trash", "untrash"],
            description: "Action to perform on email(s)"
          },
          messageIds: {
            type: "array",
            items: { type: "string" },
            description: "Message IDs to perform action on"
          },
          threadIds: {
            type: "array",
            items: { type: "string" },
            description: "Thread IDs to perform action on"
          }
        },
        required: ["action"],
        additionalProperties: false
      },
      handler: async (params) => this.emailActions(params)
    });

    // Test Connection Tool
    this.registerTool({
      name: 'test',
      description: 'Test Gmail API connection and authentication. Verifies credentials and API access.',
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      handler: async () => this.testConnection()
    });
  }

  /**
   * Refresh OAuth2 access token
   */
  private async refreshAccessToken(): Promise<void> {
    if (!this.credentials) {
      throw new Error('Gmail credentials not initialized');
    }

    try {
      const response = await fetch(this.oauthUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: this.credentials.clientId,
          client_secret: this.credentials.clientSecret,
          refresh_token: this.credentials.refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(`Token refresh failed: ${(error as any).error_description || response.statusText}`);
      }

      const data = await response.json();
      this.accessToken = (data as any).access_token;
      this.tokenExpiry = Date.now() + ((data as any).expires_in * 1000);
      
      console.log('[Gmail] Access token refreshed successfully');
    } catch (error) {
      console.error('[Gmail] Token refresh error:', error);
      throw new Error(`Failed to refresh access token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Ensure valid access token
   */
  private async ensureValidToken(): Promise<void> {
    if (!this.accessToken || Date.now() >= this.tokenExpiry - 60000) { // Refresh 1 minute before expiry
      await this.refreshAccessToken();
    }
  }

  /**
   * Rate limiting helper
   */
  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      await new Promise(resolve => setTimeout(resolve, this.rateLimitDelay - timeSinceLastRequest));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Make authenticated request to Gmail API with retry logic
   */
  private async makeRequest(
    method: string,
    endpoint: string,
    data?: any,
    retryCount: number = 0
  ): Promise<any> {
    await this.rateLimit();
    await this.ensureValidToken();

    const url = `${this.baseUrl}${endpoint}`;
    
    const options: RequestInit = {
      method,
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Gmail-MCP-Server/1.0.0'
      }
    };

    if (data && method !== 'GET') {
      options.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, options);
      
      // Handle rate limiting
      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get('Retry-After') || '60');
        console.log(`[Gmail] Rate limited, waiting ${retryAfter} seconds`);
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
        return this.makeRequest(method, endpoint, data, retryCount);
      }

      // Handle token expiry
      if (response.status === 401) {
        console.log('[Gmail] Token expired, refreshing...');
        await this.refreshAccessToken();
        if (retryCount < this.maxRetries) {
          return this.makeRequest(method, endpoint, data, retryCount + 1);
        }
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(`Gmail API error (${response.status}): ${(error as any).error?.message || response.statusText}`);
      }

      return response.json();
    } catch (error) {
      if (retryCount < this.maxRetries && error instanceof Error && !error.message.includes('401')) {
        console.log(`[Gmail] Request failed, retrying... (${retryCount + 1}/${this.maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, this.retryDelay * (retryCount + 1)));
        return this.makeRequest(method, endpoint, data, retryCount + 1);
      }
      throw error;
    }
  }

  /**
   * Tool implementations
   */
  private async sendEmail(params: any) {
    try {
      // Build email message
      const message = this.buildEmailMessage(params);
      
      // Send email
      const response = await this.makeRequest('POST', '/users/me/messages/send', {
        raw: message
      });

      return {
        success: true,
        messageId: response.id,
        threadId: response.threadId,
        labelIds: response.labelIds,
        metadata: {
          to: params.to,
          subject: params.subject,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      console.error('[Gmail] Send email error:', error);
      throw new Error(`Failed to send email: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async readEmails(params: any) {
    try {
      const queryParams = new URLSearchParams();
      if (params.query) queryParams.append('q', params.query);
      if (params.maxResults) queryParams.append('maxResults', params.maxResults.toString());
      if (params.pageToken) queryParams.append('pageToken', params.pageToken);
      if (params.includeSpamTrash) queryParams.append('includeSpamTrash', 'true');
      if (params.labelIds) queryParams.append('labelIds', params.labelIds.join(','));
      if (params.format) queryParams.append('format', params.format);

      const response = await this.makeRequest('GET', `/users/me/messages?${queryParams}`);

      // Get detailed information for each message if format is 'full'
      let messages = response.messages || [];
      if (params.format === 'full' && messages.length > 0) {
        const detailedMessages = await Promise.all(
          messages.map((msg: any) => this.getEmail({ messageId: msg.id, format: 'full' }))
        );
        messages = detailedMessages;
      }

      return {
        messages,
        nextPageToken: response.nextPageToken,
        resultSizeEstimate: response.resultSizeEstimate,
        metadata: {
          query: params.query,
          totalResults: response.resultSizeEstimate,
          returnedResults: messages.length
        }
      };
    } catch (error) {
      console.error('[Gmail] Read emails error:', error);
      throw new Error(`Failed to read emails: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async getEmail(params: { messageId: string; format?: string }) {
    try {
      const queryParams = new URLSearchParams();
      if (params.format) queryParams.append('format', params.format);

      const response = await this.makeRequest('GET', `/users/me/messages/${params.messageId}?${queryParams}`);

      return {
        message: response,
        metadata: {
          messageId: params.messageId,
          format: params.format || 'full',
          sizeEstimate: response.sizeEstimate
        }
      };
    } catch (error) {
      console.error('[Gmail] Get email error:', error);
      throw new Error(`Failed to get email: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async searchEmails(params: any) {
    try {
      const queryParams = new URLSearchParams();
      queryParams.append('q', params.query);
      if (params.maxResults) queryParams.append('maxResults', params.maxResults.toString());
      if (params.pageToken) queryParams.append('pageToken', params.pageToken);
      if (params.includeSpamTrash) queryParams.append('includeSpamTrash', 'true');

      const response = await this.makeRequest('GET', `/users/me/messages?${queryParams}`);

      return {
        messages: response.messages || [],
        nextPageToken: response.nextPageToken,
        resultSizeEstimate: response.resultSizeEstimate,
        metadata: {
          query: params.query,
          totalResults: response.resultSizeEstimate,
          returnedResults: (response.messages || []).length
        }
      };
    } catch (error) {
      console.error('[Gmail] Search emails error:', error);
      throw new Error(`Failed to search emails: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async manageLabels(params: any) {
    try {
      switch (params.action) {
        case 'list':
          const listResponse = await this.makeRequest('GET', '/users/me/labels');
          return {
            labels: listResponse.labels,
            metadata: {
              action: 'list',
              totalLabels: listResponse.labels.length
            }
          };

        case 'get':
          if (!params.labelId) {
            throw new Error('Label ID is required for get action');
          }
          const getResponse = await this.makeRequest('GET', `/users/me/labels/${params.labelId}`);
          return {
            label: getResponse,
            metadata: {
              action: 'get',
              labelId: params.labelId
            }
          };

        case 'create':
          if (!params.name) {
            throw new Error('Label name is required for create action');
          }
          const createResponse = await this.makeRequest('POST', '/users/me/labels', {
            name: params.name,
            messageListVisibility: params.messageListVisibility || 'show',
            labelListVisibility: params.labelListVisibility || 'labelShow'
          });
          return {
            label: createResponse,
            metadata: {
              action: 'create',
              labelName: params.name
            }
          };

        case 'update':
          if (!params.labelId || !params.name) {
            throw new Error('Label ID and name are required for update action');
          }
          const updateResponse = await this.makeRequest('PUT', `/users/me/labels/${params.labelId}`, {
            name: params.name,
            messageListVisibility: params.messageListVisibility,
            labelListVisibility: params.labelListVisibility
          });
          return {
            label: updateResponse,
            metadata: {
              action: 'update',
              labelId: params.labelId
            }
          };

        case 'delete':
          if (!params.labelId) {
            throw new Error('Label ID is required for delete action');
          }
          await this.makeRequest('DELETE', `/users/me/labels/${params.labelId}`);
          return {
            success: true,
            metadata: {
              action: 'delete',
              labelId: params.labelId
            }
          };

        default:
          throw new Error(`Unknown label action: ${params.action}`);
      }
    } catch (error) {
      console.error('[Gmail] Manage labels error:', error);
      throw new Error(`Failed to manage labels: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async manageThreads(params: any) {
    try {
      switch (params.action) {
        case 'list':
          const queryParams = new URLSearchParams();
          if (params.query) queryParams.append('q', params.query);
          if (params.maxResults) queryParams.append('maxResults', params.maxResults.toString());

          const listResponse = await this.makeRequest('GET', `/users/me/threads?${queryParams}`);
          return {
            threads: listResponse.threads || [],
            nextPageToken: listResponse.nextPageToken,
            resultSizeEstimate: listResponse.resultSizeEstimate,
            metadata: {
              action: 'list',
              totalResults: listResponse.resultSizeEstimate,
              returnedResults: (listResponse.threads || []).length
            }
          };

        case 'get':
          if (!params.threadId) {
            throw new Error('Thread ID is required for get action');
          }
          const getResponse = await this.makeRequest('GET', `/users/me/threads/${params.threadId}`);
          return {
            thread: getResponse,
            metadata: {
              action: 'get',
              threadId: params.threadId
            }
          };

        case 'modify':
          if (!params.threadId) {
            throw new Error('Thread ID is required for modify action');
          }
          const modifyResponse = await this.makeRequest('POST', `/users/me/threads/${params.threadId}/modify`, {
            addLabelIds: params.addLabelIds || [],
            removeLabelIds: params.removeLabelIds || []
          });
          return {
            thread: modifyResponse,
            metadata: {
              action: 'modify',
              threadId: params.threadId,
              addedLabels: params.addLabelIds || [],
              removedLabels: params.removeLabelIds || []
            }
          };

        default:
          throw new Error(`Unknown thread action: ${params.action}`);
      }
    } catch (error) {
      console.error('[Gmail] Manage threads error:', error);
      throw new Error(`Failed to manage threads: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async manageDrafts(params: any) {
    try {
      switch (params.action) {
        case 'list':
          const queryParams = new URLSearchParams();
          if (params.maxResults) queryParams.append('maxResults', params.maxResults.toString());

          const listResponse = await this.makeRequest('GET', `/users/me/drafts?${queryParams}`);
          return {
            drafts: listResponse.drafts || [],
            nextPageToken: listResponse.nextPageToken,
            resultSizeEstimate: listResponse.resultSizeEstimate,
            metadata: {
              action: 'list',
              totalResults: listResponse.resultSizeEstimate,
              returnedResults: (listResponse.drafts || []).length
            }
          };

        case 'get':
          if (!params.draftId) {
            throw new Error('Draft ID is required for get action');
          }
          const getResponse = await this.makeRequest('GET', `/users/me/drafts/${params.draftId}`);
          return {
            draft: getResponse,
            metadata: {
              action: 'get',
              draftId: params.draftId
            }
          };

        case 'create':
          if (!params.message) {
            throw new Error('Message is required for create action');
          }
          const message = this.buildEmailMessage(params.message);
          const createResponse = await this.makeRequest('POST', '/users/me/drafts', {
            message: { raw: message }
          });
          return {
            draft: createResponse,
            metadata: {
              action: 'create'
            }
          };

        case 'update':
          if (!params.draftId || !params.message) {
            throw new Error('Draft ID and message are required for update action');
          }
          const updateMessage = this.buildEmailMessage(params.message);
          const updateResponse = await this.makeRequest('PUT', `/users/me/drafts/${params.draftId}`, {
            message: { raw: updateMessage }
          });
          return {
            draft: updateResponse,
            metadata: {
              action: 'update',
              draftId: params.draftId
            }
          };

        case 'delete':
          if (!params.draftId) {
            throw new Error('Draft ID is required for delete action');
          }
          await this.makeRequest('DELETE', `/users/me/drafts/${params.draftId}`);
          return {
            success: true,
            metadata: {
              action: 'delete',
              draftId: params.draftId
            }
          };

        case 'send':
          if (!params.draftId) {
            throw new Error('Draft ID is required for send action');
          }
          const sendResponse = await this.makeRequest('POST', `/users/me/drafts/${params.draftId}/send`);
          return {
            message: sendResponse,
            metadata: {
              action: 'send',
              draftId: params.draftId
            }
          };

        default:
          throw new Error(`Unknown draft action: ${params.action}`);
      }
    } catch (error) {
      console.error('[Gmail] Manage drafts error:', error);
      throw new Error(`Failed to manage drafts: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async manageAttachments(params: any) {
    try {
      switch (params.action) {
        case 'get_info':
          const infoResponse = await this.makeRequest('GET', `/users/me/messages/${params.messageId}/attachments/${params.attachmentId}`);
          return {
            attachment: infoResponse,
            metadata: {
              action: 'get_info',
              messageId: params.messageId,
              attachmentId: params.attachmentId
            }
          };

        case 'download':
          const downloadResponse = await this.makeRequest('GET', `/users/me/messages/${params.messageId}/attachments/${params.attachmentId}`);
          return {
            attachment: downloadResponse,
            data: downloadResponse.data,
            size: downloadResponse.size,
            metadata: {
              action: 'download',
              messageId: params.messageId,
              attachmentId: params.attachmentId
            }
          };

        default:
          throw new Error(`Unknown attachment action: ${params.action}`);
      }
    } catch (error) {
      console.error('[Gmail] Manage attachments error:', error);
      throw new Error(`Failed to manage attachments: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async emailActions(params: any) {
    try {
      const { action, messageIds, threadIds } = params;
      
      if (!messageIds && !threadIds) {
        throw new Error('Either messageIds or threadIds must be provided');
      }

      const requests: any[] = [];
      
      // Build batch requests
      if (messageIds) {
        for (const messageId of messageIds) {
          requests.push({
            id: messageId,
            method: this.getActionMethod(action),
            endpoint: `/users/me/messages/${messageId}/modify`
          });
        }
      }
      
      if (threadIds) {
        for (const threadId of threadIds) {
          requests.push({
            id: threadId,
            method: this.getActionMethod(action),
            endpoint: `/users/me/threads/${threadId}/modify`
          });
        }
      }

      // Execute batch requests
      const results = await Promise.allSettled(
        requests.map(async (req) => {
          const body = this.getActionBody(action);
          return this.makeRequest(req.method, req.endpoint, body);
        })
      );

      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;

      return {
        success: true,
        results: {
          successful,
          failed,
          total: results.length
        },
        metadata: {
          action,
          messageIds: messageIds || [],
          threadIds: threadIds || []
        }
      };
    } catch (error) {
      console.error('[Gmail] Email actions error:', error);
      throw new Error(`Failed to perform email actions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async testConnection() {
    try {
      console.log('[Gmail Test] Starting connection test');
      console.log('[Gmail Test] Credentials present:', !!this.credentials);
      console.log('[Gmail Test] Access token present:', !!this.accessToken);
      
      // Test API access by getting user profile
      const response = await this.makeRequest('GET', '/users/me/profile');
      
      console.log('[Gmail Test] Test successful');
      return {
        success: true,
        message: 'Gmail API connection successful',
        user: {
          emailAddress: response.emailAddress,
          messagesTotal: response.messagesTotal,
          threadsTotal: response.threadsTotal,
          historyId: response.historyId
        },
        api_version: 'v1'
      };
    } catch (error: any) {
      console.error('[Gmail Test] Test failed:', error);
      return {
        success: false,
        error: error.message || 'Connection test failed',
        details: error
      };
    }
  }

  /**
   * Helper methods
   */
  private buildEmailMessage(params: any): string {
    const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    let message = '';

    // Headers
    message += `To: ${params.to.join(', ')}\r\n`;
    if (params.cc && params.cc.length > 0) {
      message += `Cc: ${params.cc.join(', ')}\r\n`;
    }
    if (params.bcc && params.bcc.length > 0) {
      message += `Bcc: ${params.bcc.join(', ')}\r\n`;
    }
    message += `Subject: ${params.subject}\r\n`;
    if (params.replyTo) {
      message += `Reply-To: ${params.replyTo}\r\n`;
    }
    
    // Custom headers
    if (params.headers) {
      for (const [key, value] of Object.entries(params.headers)) {
        message += `${key}: ${value}\r\n`;
      }
    }

    // Content type
    if (params.attachments && params.attachments.length > 0) {
      message += `Content-Type: multipart/mixed; boundary="${boundary}"\r\n`;
      message += `MIME-Version: 1.0\r\n\r\n`;
      
      // Body part
      message += `--${boundary}\r\n`;
      message += `Content-Type: ${params.isHtml ? 'text/html' : 'text/plain'}; charset=UTF-8\r\n\r\n`;
      message += `${params.body}\r\n\r\n`;
      
      // Attachments
      for (const attachment of params.attachments) {
        message += `--${boundary}\r\n`;
        message += `Content-Type: ${attachment.mimeType}\r\n`;
        message += `Content-Disposition: attachment; filename="${attachment.filename}"\r\n`;
        message += `Content-Transfer-Encoding: base64\r\n\r\n`;
        message += `${attachment.content}\r\n\r\n`;
      }
      
      message += `--${boundary}--\r\n`;
    } else {
      message += `Content-Type: ${params.isHtml ? 'text/html' : 'text/plain'}; charset=UTF-8\r\n`;
      message += `MIME-Version: 1.0\r\n\r\n`;
      message += `${params.body}\r\n`;
    }

    return Buffer.from(message).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  private getActionMethod(action: string): string {
    switch (action) {
      case 'mark_read':
      case 'mark_unread':
      case 'star':
      case 'unstar':
      case 'archive':
      case 'unarchive':
      case 'delete':
      case 'trash':
      case 'untrash':
        return 'POST';
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  }

  private getActionBody(action: string): any {
    switch (action) {
      case 'mark_read':
        return { removeLabelIds: ['UNREAD'] };
      case 'mark_unread':
        return { addLabelIds: ['UNREAD'] };
      case 'star':
        return { addLabelIds: ['STARRED'] };
      case 'unstar':
        return { removeLabelIds: ['STARRED'] };
      case 'archive':
        return { removeLabelIds: ['INBOX'] };
      case 'unarchive':
        return { addLabelIds: ['INBOX'] };
      case 'delete':
        return { removeLabelIds: ['INBOX', 'SENT', 'DRAFT'] };
      case 'trash':
        return { addLabelIds: ['TRASH'] };
      case 'untrash':
        return { removeLabelIds: ['TRASH'] };
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  }

  /**
   * Validate credentials
   */
  async validateCredentials(credentials: Record<string, unknown>): Promise<boolean> {
    try {
      const creds = credentials as unknown as GmailCredentials;
      
      if (!creds.clientId || !creds.clientSecret || !creds.refreshToken) {
        console.log('[Gmail validateCredentials] Missing required credentials');
        return false;
      }

      console.log('[Gmail validateCredentials] Testing OAuth2 credentials...');

      // Test token refresh
      const response = await fetch(this.oauthUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          refresh_token: creds.refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      console.log('[Gmail validateCredentials] Token refresh response status:', response.status);
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        console.error('[Gmail validateCredentials] Token refresh failed:', error);
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Gmail credential validation error:', error);
      return false;
    }
  }

  /**
   * Get required credentials
   */
  getRequiredCredentials(): string[] {
    return ['clientId', 'clientSecret', 'refreshToken'];
  }

  /**
   * Get capabilities for database storage
   */
  getCapabilities() {
    const tools = this.tools
      .filter(tool => tool.name !== 'test')
      .map(tool => {
        return {
          name: tool.name,
          description: tool.description,
          category: this.determineToolCategory(tool.name),
          inputSchema: tool.inputSchema,
          serverIntegration: 'gmail_api',
          supportsBatch: tool.name.includes('actions') || tool.name.includes('manage'),
          requiresAuth: true,
          rateLimited: true
        };
      });
    
    return { 
      tools,
      metadata: {
        provider: 'google',
        service: 'gmail',
        version: 'v1',
        features: [
          'oauth2',
          'email_sending',
          'email_reading',
          'search',
          'labels',
          'threads',
          'drafts',
          'attachments',
          'batch_operations'
        ]
      }
    };
  }

  /**
   * Determine tool category based on name and functionality
   */
  private determineToolCategory(toolName: string): string {
    if (toolName.includes('send') || toolName.includes('draft')) return 'communication';
    if (toolName.includes('read') || toolName.includes('search') || toolName.includes('get')) return 'retrieval';
    if (toolName.includes('manage') || toolName.includes('actions')) return 'management';
    if (toolName.includes('attachment')) return 'files';
    return 'general';
  }

  /**
   * Cleanup method
   */
  async cleanup(): Promise<void> {
    // Clear sensitive data
    this.credentials = null;
    this.accessToken = '';
    this.tokenExpiry = 0;
  }

  /**
   * Static method for capability sync
   */
  static getCapabilities() {
    const instance = new GmailTrueMCPServer({ id: 'temp', name: 'gmail', capabilities: {} });
    return instance.getCapabilities();
  }
}