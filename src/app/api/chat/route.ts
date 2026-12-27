import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import {
  busyUsers,
  errorResponse,
  errorText,
  readJsonBody,
  requireAuth,
} from "@/lib/auth";
import { turn, type ToolCaller } from "@/lib/genie";
import { connectGenie } from "@/lib/mcp";
import { check, withDialogue } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  let message: string;
  try {
    const body = (await readJsonBody(request)) as { message?: unknown };
    message = z.string().trim().min(1).max(750).parse(body?.message);
    check(!busyUsers.has(auth.user), "Wait for the current reply", 409);
  } catch (e) {
    return errorResponse(e);
  }

  busyUsers.add(auth.user);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (type: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`),
          );
        } catch {
          // Client disconnected
        }
      };

      let client: Awaited<ReturnType<typeof connectGenie>> | undefined;
      try {
        client = await connectGenie(auth.user);
        const call: ToolCaller = async <T = Record<string, unknown>>(
          name: string,
          args: Record<string, unknown> = {},
        ): Promise<T> => {
          const result = await client!.callTool({ name, arguments: args });
          const data = result.structuredContent as Record<string, unknown>;
          const contentItems = result.content as Array<{ text?: string }>;
          const errMsg = contentItems?.[0]?.text ?? "Tool error";
          const summary = result.isError
            ? errMsg
            : Array.isArray(data?.restaurants)
              ? `${data.restaurants.length} restaurants`
              : Array.isArray(data?.dishes)
                ? `${data.dishes.length} dishes`
                : String(data?.status ?? `₹${data?.total}`);

          emit("tool", {
            name,
            args: name === "place_order" ? {} : args,
            ok: !result.isError,
            summary,
          });
          check(!result.isError, errMsg);
          return data as T;
        };

        const result = await withDialogue(auth.user, (ctx) =>
          turn(auth.user, message, call, ctx),
        );

        for (const word of result.text.match(/\S+\s*/g) ?? []) {
          emit("text", word);
          if (process.env.FAST !== "1") await delay(18);
        }
        emit("done", result);
      } catch (e) {
        emit("error", errorText(e));
      } finally {
        busyUsers.delete(auth.user);
        await client?.close().catch(() => undefined);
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
