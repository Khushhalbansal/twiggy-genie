import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ProfileRecord } from '@/lib/auth/resolve';
import { getToolSpecs } from './tools';

function toMcpResult(result: unknown) {
  const isErr = typeof result === 'object' && result !== null && 'ok' in result && result.ok === false;
  return {
    isError: isErr,
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
  };
}

export function createTwiggyMcpServer(profile: ProfileRecord) {
  const server = new McpServer({
    name: 'twiggy-genie-mcp',
    version: '1.0.0',
  });

  const specs = getToolSpecs(profile, 'mcp');

  server.registerTool(
    'search_restaurants',
    { title: 'Search Restaurants', description: specs.search_restaurants.description, inputSchema: specs.search_restaurants.inputSchema },
    async (args) => toMcpResult(await specs.search_restaurants.run(args)),
  );
  server.registerTool(
    'get_menu',
    { title: 'Get Menu', description: specs.get_menu.description, inputSchema: specs.get_menu.inputSchema },
    async (args) => toMcpResult(await specs.get_menu.run(args)),
  );
  server.registerTool(
    'add_to_cart',
    { title: 'Add to Cart', description: specs.add_to_cart.description, inputSchema: specs.add_to_cart.inputSchema },
    async (args) => toMcpResult(await specs.add_to_cart.run(args)),
  );
  server.registerTool(
    'view_cart',
    { title: 'View Cart', description: specs.view_cart.description, inputSchema: specs.view_cart.inputSchema },
    async () => toMcpResult(await specs.view_cart.run()),
  );
  server.registerTool(
    'preview_order',
    { title: 'Preview Order', description: specs.preview_order.description, inputSchema: specs.preview_order.inputSchema },
    async () => toMcpResult(await specs.preview_order.run()),
  );
  server.registerTool(
    'place_order',
    { title: 'Place Order', description: specs.place_order.description, inputSchema: specs.place_order.inputSchema },
    async (args) => toMcpResult(await specs.place_order.run(args)),
  );
  server.registerTool(
    'track_order',
    { title: 'Track Order', description: specs.track_order.description, inputSchema: specs.track_order.inputSchema },
    async (args) => toMcpResult(await specs.track_order.run(args)),
  );
  server.registerTool(
    'cancel_order',
    { title: 'Cancel Order', description: specs.cancel_order.description, inputSchema: specs.cancel_order.inputSchema },
    async (args) => toMcpResult(await specs.cancel_order.run(args)),
  );

  return server;
}
