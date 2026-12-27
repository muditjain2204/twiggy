import { once } from "node:events";
import assert from "node:assert/strict";
export async function fixture() {
  assert(
    process.env.DATABASE_URL,
    "Point DATABASE_URL at a test Postgres database",
  );
  process.env.FAST = "1";
  delete process.env.GENIE_MODEL;
  const { app } = await import("../server.js");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  async function request(
    path,
    body,
    token,
    method = body ? "POST" : "GET",
    status = 200,
  ) {
    const res = await fetch(base + path, {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
    });
    const raw = await res.text();
    assert.equal(res.status, status, path + " " + raw.slice(0, 180));
    return path === "/api/chat"
      ? raw
          .split("\n")
          .filter((l) => l.startsWith("data: "))
          .map((l) => JSON.parse(l.slice(6)))
      : JSON.parse(raw);
  }
  async function token(profile = {}) {
    return (await request("/api/eval/token", profile)).token;
  }
  async function chat(key, message) {
    const events = await request("/api/chat", { message }, key);
    const result = events.at(-1);
    assert.equal(result.type, "done", JSON.stringify(result));
    return {
      ...result.data,
      calls: events.filter((e) => e.type === "tool").map((e) => e.data),
    };
  }
  return {
    base,
    request,
    token,
    chat,
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
