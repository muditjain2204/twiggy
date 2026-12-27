import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { tools, execute } from "./commerce.js";
import { ZodError } from "zod";

export function errorText(e) {
  if (e instanceof ZodError)
    return e.issues.map((i) => i.path.join(".") + " " + i.message).join(", ");
  if (e.status) return e.message;
  console.error(e);
  return "Unexpected error. Please try again.";
}

function makeServer(user) {
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });
  for (const [name, t] of Object.entries(tools)) {
    server.registerTool(
      name,
      {
        description: t.description,
        inputSchema: t.input,
        outputSchema: t.output,
      },
      async (args) => {
        try {
          const data = await execute(user, name, args);
          return {
            structuredContent: data,
            content: [{ type: "text", text: JSON.stringify(data) }],
          };
        } catch (e) {
          return {
            isError: true,
            content: [{ type: "text", text: errorText(e) }],
          };
        }
      },
    );
  }
  return server;
}
export async function connectGenie(user) {
  const [left, right] = InMemoryTransport.createLinkedPair();
  const server = makeServer(user);
  const client = new Client({ name: "genie", version: "1.0.0" });
  await server.connect(left);
  await client.connect(right);
  return client;
}
export async function handleMcp(req, res) {
  const server = makeServer(req.user);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on("close", () => server.close().catch(() => {}));
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}
export async function connect(url, token) {
  const client = new Client({ name: "genie", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      requestInit: { headers: { Authorization: "Bearer " + token } },
    }),
  );
  return client;
}
