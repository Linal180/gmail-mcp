/**
 * True JSON Base Class for MCP Servers
 * Provides the foundation for MCP-compliant servers with JSON Schema validation
 */

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: any;
  handler: (params: any) => Promise<any>;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  capabilities: Record<string, any>;
}

export interface MCPExecutionContext {
  action: string;
  parameters: Record<string, any>;
  agentConfiguration?: Record<string, any>;
}

export interface MCPExecutionResult {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: Record<string, any>;
}

export abstract class TrueJSONBase {
  protected tools: MCPTool[] = [];
  protected config: MCPServerConfig;

  constructor(config: MCPServerConfig) {
    this.config = config;
  }

  /**
   * Register a tool with the server
   */
  protected registerTool(tool: MCPTool): void {
    this.tools.push(tool);
  }

  /**
   * Register all tools for this server
   */
  protected abstract registerTools(): void;

  /**
   * Initialize with credentials
   */
  protected abstract initializeWithCredentials(credentials: Record<string, unknown>): Promise<void>;

  /**
   * Execute a tool action
   */
  async execute(context: MCPExecutionContext): Promise<MCPExecutionResult> {
    try {
      const tool = this.tools.find(t => t.name === context.action);
      if (!tool) {
        return {
          success: false,
          error: `Tool '${context.action}' not found`
        };
      }

      // Validate parameters against schema
      const validationResult = this.validateParameters(context.parameters, tool.inputSchema);
      if (!validationResult.valid) {
        return {
          success: false,
          error: `Invalid parameters: ${validationResult.errors.join(', ')}`
        };
      }

      // Execute the tool
      const result = await tool.handler(context.parameters);
      
      return {
        success: true,
        data: result,
        metadata: {
          tool: context.action,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        metadata: {
          tool: context.action,
          timestamp: new Date().toISOString()
        }
      };
    }
  }

  /**
   * Validate parameters against JSON Schema
   */
  private validateParameters(params: any, schema: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    // Basic validation - in a real implementation, you'd use a proper JSON Schema validator
    if (schema.required) {
      for (const field of schema.required) {
        if (!(field in params)) {
          errors.push(`Missing required field: ${field}`);
        }
      }
    }

    if (schema.properties) {
      for (const [field, fieldSchema] of Object.entries(schema.properties)) {
        if (field in params) {
          const value = params[field];
          const fieldSchemaTyped = fieldSchema as any;
          
          // Type validation
          if (fieldSchemaTyped.type === 'string' && typeof value !== 'string') {
            errors.push(`Field '${field}' must be a string`);
          } else if (fieldSchemaTyped.type === 'number' && typeof value !== 'number') {
            errors.push(`Field '${field}' must be a number`);
          } else if (fieldSchemaTyped.type === 'boolean' && typeof value !== 'boolean') {
            errors.push(`Field '${field}' must be a boolean`);
          } else if (fieldSchemaTyped.type === 'array' && !Array.isArray(value)) {
            errors.push(`Field '${field}' must be an array`);
          } else if (fieldSchemaTyped.type === 'object' && typeof value !== 'object') {
            errors.push(`Field '${field}' must be an object`);
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate credentials
   */
  abstract validateCredentials(credentials: Record<string, unknown>): Promise<boolean>;

  /**
   * Get required credentials
   */
  abstract getRequiredCredentials(): string[];

  /**
   * Get capabilities
   */
  abstract getCapabilities(): any;

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    // Override in subclasses if needed
  }
}