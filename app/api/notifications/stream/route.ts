import { NextResponse } from 'next/server';
import { subscribe, unsubscribe } from '@/lib/sseHub';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  let clientId: string | null = null;

  const stream = new ReadableStream({
    start(controller) {
      clientId = subscribe(controller);
      // Establish connection
      try { controller.enqueue(`: connected\n\n`); } catch {}

      // Keepalive ping every 25s to prevent browser/proxy timeouts
      const ping = setInterval(() => {
        try {
          controller.enqueue(`: ping\n\n`);
        } catch {
          clearInterval(ping);
          if (clientId) { unsubscribe(clientId); clientId = null; }
        }
      }, 25000);

      // Store interval ref for cleanup
      // @ts-ignore
      controller._pingInterval = ping;
    },
    cancel() {
      // @ts-ignore
      if (this._pingInterval) clearInterval(this._pingInterval);
      if (clientId) { unsubscribe(clientId); clientId = null; }
    }
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
