import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { tools, execute } from "./commerce";
import { errorText } from "./auth";

export { errorText };

function makeServer(user: string): McpServer {
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });
  for (const [name, t] of Object.entries(tools)) {
    const register = server.registerTool.bind(server) as (
      toolName: string,
      config: {
        description: string;
        inputSchema: unknown;
        outputSchema: unknown;
      },
      handler: (args: unknown) => Promise<{
        structuredContent?: Record<string, unknown>;
        isError?: boolean;
        content: Array<{ type: "text"; text: string }>;
      }>,
    ) => unknown;
    register(
      name,
      {
        description: t.description,
        inputSchema: t.input,
        outputSchema: t.output,
      },
      async (args: unknown) => {
        try {
          const data = (await execute(user, name, args)) as Record<
            string,
            unknown
          >;
          return {
            structuredContent: data,
            content: [{ type: "text" as const, text: JSON.stringify(data) }],
          };
        } catch (e) {
          return {
            isError: true,
            content: [{ type: "text" as const, text: errorText(e) }],
          };
        }
      },
    );
  }
  return server;
}

export async function connectGenie(user: string): Promise<Client> {
  const [left, right] = InMemoryTransport.createLinkedPair();
  const server = makeServer(user);
  const client = new Client({ name: "genie", version: "1.0.0" });
  await server.connect(left);
  await client.connect(right);
  return client;
}

export async function handleMcpRequest(
  user: string,
  request: Request,
): Promise<Response> {
  const server = makeServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close().catch(() => undefined);
  }
}

export async function connect(url: string, token: string): Promise<Client> {
  const client = new Client({ name: "genie", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  return client;
}
