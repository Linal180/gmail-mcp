/**
 * MCP Server Manager
 * Manages MCP servers and their lifecycle
 */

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

export class DynamicMCPServerManager {
  private servers: Map<string, any> = new Map();

  /**
   * Register a server
   */
  registerServer(id: string, server: any): void {
    this.servers.set(id, server);
  }

  /**
   * Get a server by ID
   */
  getServer(id: string): any {
    return this.servers.get(id);
  }

  /**
   * List all servers
   */
  listServers(): string[] {
    return Array.from(this.servers.keys());
  }

  /**
   * Remove a server
   */
  removeServer(id: string): boolean {
    return this.servers.delete(id);
  }

  /**
   * Cleanup all servers
   */
  async cleanup(): Promise<void> {
    for (const server of this.servers.values()) {
      if (server.cleanup) {
        await server.cleanup();
      }
    }
    this.servers.clear();
  }
}