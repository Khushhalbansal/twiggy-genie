import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { createTwiggyMcpServer } from '@/lib/mcp/server';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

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

  const rl = checkRateLimit(`mcp:${profile.id}:${getClientIp(req)}`, 300, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec);

  const server = createTwiggyMcpServer(profile);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } catch (err) {
    return Response.json(
      {
        jsonrpc: '2.0',
        error: { code: -32603, message: err instanceof Error ? err.message : 'Internal MCP error' },
        id: null,
      },
      { status: 500 },
    );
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
