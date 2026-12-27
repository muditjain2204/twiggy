import { setTimeout as delay } from "node:timers/promises";
import { requireAuth } from "@/lib/auth";
import { execute, orders } from "@/lib/commerce";
import { identify } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const write = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream closed by client
        }
      };
      const emit = (type: string, data: unknown) =>
        write(`data: ${JSON.stringify({ type, data })}\n\n`);

      const until = Date.now() + 22000;
      let last = "";
      try {
        while (
          !request.signal.aborted &&
          Date.now() < until &&
          (await identify(auth.token))
        ) {
          const [history, cart] = await Promise.all([
            orders(auth.user),
            execute(auth.user, "view_cart", {}),
          ]);
          const data = { orders: history, cart };
          const serialized = JSON.stringify(data);
          if (serialized !== last) {
            last = serialized;
            emit("state", data);
          } else {
            write(": connected\n\n");
          }
          await delay(1500, undefined, { signal: request.signal }).catch(
            () => undefined,
          );
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
