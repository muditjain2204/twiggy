import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, identify, initialize } from "./store";

export function errorText(e: unknown): string {
  if (e instanceof ZodError) {
    return e.issues.map((i) => `${i.path.join(".")} ${i.message}`).join(", ");
  }
  if (e instanceof AppError) return e.message;
  console.error(e);
  return "Unexpected error. Please try again.";
}

export function errorResponse(e: unknown): NextResponse {
  const status =
    e instanceof AppError ? e.status : e instanceof ZodError ? 400 : 500;
  return NextResponse.json(
    { error: errorText(e) },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function jsonNoStore(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (raw.length > 16384) {
    throw new AppError("Request body too large", 413);
  }
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError("Invalid JSON body", 400);
  }
}

export async function requireAuth(
  request: Request,
): Promise<
  | { ok: true; user: string; token: string }
  | { ok: false; response: NextResponse }
> {
  try {
    await initialize();
  } catch (e) {
    return { ok: false, response: errorResponse(e) };
  }
  const authHeader = request.headers.get("authorization") || "";
  const token = /^Bearer ([\w-]+)$/i.exec(authHeader)?.[1];
  const user = token ? await identify(token) : undefined;
  if (!token || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "A valid bearer token is required." },
        {
          status: 401,
          headers: {
            "WWW-Authenticate": "Bearer",
            "Cache-Control": "no-store",
          },
        },
      ),
    };
  }
  return { ok: true, user, token };
}

export const busyUsers: Set<string> =
  (globalThis as { __twiggyBusyUsers?: Set<string> }).__twiggyBusyUsers ??
  new Set<string>();
(globalThis as { __twiggyBusyUsers?: Set<string> }).__twiggyBusyUsers =
  busyUsers;
