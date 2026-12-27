import "./load-env";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import type { ChatResult, ToolTraceEvent } from "../src/lib/types";

export interface FixtureHandle {
  base: string;
  request: <T = unknown>(
    path: string,
    body?: unknown,
    token?: string | null,
    method?: string,
    status?: number,
  ) => Promise<T>;
  token: (profile?: Record<string, unknown>) => Promise<string>;
  chat: (
    key: string,
    message: string,
  ) => Promise<ChatResult & { calls: ToolTraceEvent[] }>;
  close: () => void;
}

async function waitForHealth(base: string, timeoutMs = 45_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${base}/health`);
}

export async function fixture(): Promise<FixtureHandle> {
  assert(
    process.env.DATABASE_URL,
    "Point DATABASE_URL at a test Postgres database",
  );
  const existingBase = process.env.TEST_BASE_URL;
  let child: ChildProcess | undefined;
  let base = existingBase ?? "http://127.0.0.1:3199";

  if (!existingBase) {
    const port = String(3200 + Math.floor(Math.random() * 500));
    base = `http://127.0.0.1:${port}`;
    child = spawn(
      "npm",
      ["run", "start", "--", "-p", port, "-H", "127.0.0.1"],
      {
        env: { ...process.env, FAST: "1", GENIE_MODEL: "" },
        stdio: "ignore",
        detached: true,
      },
    );
    await waitForHealth(base);
  }

  async function request<T = unknown>(
    path: string,
    body?: unknown,
    token?: string | null,
    method = body !== undefined ? "POST" : "GET",
    status = 200,
  ): Promise<T> {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(base + path, {
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
    const raw = await res.text();
    assert.equal(res.status, status, `${path} ${raw.slice(0, 180)}`);
    return (
      path === "/api/chat"
        ? raw
            .split("\n")
            .filter((l) => l.startsWith("data: "))
            .map((l) => JSON.parse(l.slice(6)))
        : JSON.parse(raw)
    ) as T;
  }

  async function token(profile: Record<string, unknown> = {}): Promise<string> {
    return (await request<{ token: string }>("/api/eval/token", profile)).token;
  }

  async function chat(
    key: string,
    message: string,
  ): Promise<ChatResult & { calls: ToolTraceEvent[] }> {
    const events = await request<Array<{ type: string; data: unknown }>>(
      "/api/chat",
      { message },
      key,
    );
    const result = events.at(-1);
    assert.equal(result?.type, "done", JSON.stringify(result));
    return {
      ...(result!.data as ChatResult),
      calls: events
        .filter((e) => e.type === "tool")
        .map((e) => e.data as ToolTraceEvent),
    };
  }

  return {
    base,
    request,
    token,
    chat,
    close() {
      if (child?.pid) {
        try {
          process.kill(-child.pid, "SIGTERM");
        } catch {
          child.kill("SIGTERM");
        }
      }
    },
  };
}
