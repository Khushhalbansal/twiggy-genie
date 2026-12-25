import { resolveAuthContext } from '@/lib/auth/resolve';
import { trackOrder } from '@/lib/commerce/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** G3: Live order status pushed via Server-Sent Events using deterministic lifecycle ticks. */
export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await resolveAuthContext(req);
  if (!profile) return new Response('Unauthorized', { status: 401 });

  const { id } = await context.params;
  const initial = await trackOrder(profile, id, 'rest');
  if (!initial.found) return new Response('Order not found', { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let lastStatus = '';
      const push = async () => {
        const snap = await trackOrder(profile, id, 'sse');
        if (!snap.found) return true;
        if (snap.status !== lastStatus) {
          lastStatus = snap.status ?? '';
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(snap)}\n\n`));
        }
        return snap.status === 'DELIVERED' || snap.status === 'CANCELLED';
      };

      const doneNow = await push();
      if (doneNow) {
        controller.close();
        return;
      }

      const timer = setInterval(async () => {
        try {
          const done = await push();
          if (done) {
            clearInterval(timer);
            controller.close();
          }
        } catch {
          clearInterval(timer);
          controller.close();
        }
      }, 4000);

      req.signal.addEventListener('abort', () => {
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
