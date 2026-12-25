import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { createTwiggyMcpServer } from '@/lib/mcp/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handleMcp(req: Request): Promise<Response> {
  const profile = await resolveAuthContext(req);
  if (!profile) {
    return Response.json(
      {
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Unauthorized. Provide Authorization: Bearer <token> from POST /api/eval/token or sign in.',
        },
        id: null,
      },
      { status: 401 },
    );
  }

  const server = createTwiggyMcpServer(profile);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    await server.close().catch(() => undefined);
  }
}

export async function POST(req: Request) {
  return handleMcp(req);
}

export async function GET(req: Request) {
  return handleMcp(req);
}

export async function DELETE(req: Request) {
  return handleMcp(req);
}
