#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

class BackendDeveloperServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'backend-developer-server',
        version: '0.1.0',
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();

    // Error handling
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'generate_backend_code',
          description: 'Generate backend code using AI model',
          inputSchema: {
            type: 'object',
            properties: {
              prompt: {
                type: 'string',
                description: 'The prompt for code generation',
              },
            },
            required: ['prompt'],
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      if (request.params.name !== 'generate_backend_code') {
        throw new McpError(
          ErrorCode.MethodNotFound,
          `Unknown tool: ${request.params.name}`
        );
      }

      if (!request.params.arguments || typeof request.params.arguments.prompt !== 'string') {
        throw new McpError(
          ErrorCode.InvalidParams,
          'Invalid arguments for generate_backend_code'
        );
      }

      const prompt = request.params.arguments.prompt;

      try {
        const output = await new Promise<string>((resolve, reject) => {
          const pythonProcess = spawn('python', ['inference.py', prompt], {
            cwd: __dirname + '/../',
          });
          let stdout = '';
          let stderr = '';

          pythonProcess.stdout.on('data', (data) => {
            stdout += data.toString();
          });

          pythonProcess.stderr.on('data', (data) => {
            stderr += data.toString();
          });

          pythonProcess.on('close', (code) => {
            if (code !== 0) {
              reject(new Error(`Python process exited with code ${code}: ${stderr}`));
            } else {
              resolve(stdout.trim());
            }
          });

          pythonProcess.on('error', (error) => {
            reject(error);
          });
        });

        return {
          content: [
            {
              type: 'text',
              text: output,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error generating code: ${(error as Error).message}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Backend Developer MCP server running on stdio');
  }
}

const server = new BackendDeveloperServer();
server.run().catch(console.error);
