import { invite, stopGroup, contribute } from "./groups.js";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import {
  createUser,
  initialize,
  reset,
  withDialogue,
  authenticate,
  load,
  identify,
  logout,
  check,
} from "./store.js";
import { execute, orders, updateProfile } from "./commerce.js";
import { handleMcp, connectGenie, errorText } from "./mcp.js";
import { turn } from "./genie.js";

export const app = express();
if (process.env.VERCEL) app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": null,
        "frame-ancestors": [
          "'self'",
          "https://chatgpt.com",
          "https://*.chatgpt.com",
        ],
      },
    },
    frameguard: false,
  }),
);
app.use(express.static("web"));
for (const font of ["dm-sans", "bricolage-grotesque"])
  app.get("/" + font + ".woff2", (req, res) =>
    res.sendFile(
      resolve(
        "node_modules/@fontsource-variable/" +
          font +
          "/files/" +
          font +
          "-latin-wght-normal.woff2",
      ),
    ),
  );
app.get("/icons.js", (req, res) =>
  res.sendFile(resolve("node_modules/lucide/dist/umd/lucide.min.js")),
);
app.use(async (req, res, next) => {
  await initialize();
  next();
});
app.get("/health", (_, res) => res.json({ ok: true }));
app.use(express.json({ limit: "16kb" }));
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
const authLimit = rateLimit({ windowMs: 60000, limit: 40 });
app.post(
  "/api/eval/token",
  rateLimit({ windowMs: 60000, limit: 180 }),
  async (req, res) => res.json(await createUser(req.body)),
);
for (const route of ["signup", "login"])
  app.post("/api/" + route, authLimit, async (req, res) =>
    res.json(await authenticate(req.body, route === "signup")),
  );
app.use(async (req, res, next) => {
  req.token = /^Bearer ([\w-]+)$/i.exec(req.headers.authorization || "")?.[1];
  req.user = req.token && (await identify(req.token));
  if (!req.user)
    return res
      .set("WWW-Authenticate", "Bearer")
      .status(401)
      .json({ error: "A valid bearer token is required." });
  next();
});
app.post("/mcp", handleMcp);
app.all("/mcp", (_, res) => res.set("Allow", "POST").sendStatus(405));
app.post("/api/logout", async (req, res) => {
  await stopGroup(req.user);
  await reset(req.user);
  await logout(req.token);
  res.json({ ok: true });
});
app.get("/api/profile", async (req, res) => {
  const { email, profile } = await load(req.user);
  res.json({ email, profile });
});
app.put("/api/profile", async (req, res) => {
  const profile = await updateProfile(req.user, req.body);
  res.json({ profile });
});
app.post("/api/group", async (req, res) => res.json(await invite(req.user)));
app.delete("/api/group", async (req, res) => {
  await stopGroup(req.user);
  res.json({ ok: true });
});
app.post(
  "/api/group/join",
  rateLimit({ windowMs: 60000, limit: 90 }),
  async (req, res) => res.json(await contribute(req.user, req.body)),
);
app.get("/api/orders", async (req, res) => res.json(await orders(req.user)));
app.post("/api/tools/:name", async (req, res) =>
  res.json(await execute(req.user, req.params.name, req.body ?? {})),
);
function stream(res) {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  return (type, data) =>
    res.write("data: " + JSON.stringify({ type, data }) + "\n\n");
}
app.get("/api/events", async (req, res) => {
  const emit = stream(res);
  const until = Date.now() + 22000;
  let last = "";
  try {
    while (
      !res.destroyed &&
      !res.writableEnded &&
      Date.now() < until &&
      (await identify(req.token))
    ) {
      const [history, cart] = await Promise.all([
        orders(req.user),
        execute(req.user, "view_cart", {}),
      ]);
      const data = { orders: history, cart };
      const value = JSON.stringify(data);
      if (value !== last) {
        last = value;
        emit("state", data);
      } else res.write(": connected\n\n");
      await delay(1500);
    }
  } finally {
    res.end();
  }
});
const busy = new Set();
app.post("/api/chat/reset", async (req, res) => {
  check(!busy.has(req.user), "Wait for the current reply", 409);
  await stopGroup(req.user);
  await reset(req.user);
  res.json({ ok: true });
});
app.post("/api/chat", async (req, res) => {
  const message = z.string().trim().min(1).max(750).parse(req.body?.message);
  check(!busy.has(req.user), "Wait for the current reply", 409);
  busy.add(req.user);
  let client;
  const emit = stream(res);
  try {
    client = await connectGenie(req.user);
    const call = async (name, args = {}) => {
      const result = await client.callTool({ name, arguments: args });
      const data = result.structuredContent;
      emit("tool", {
        name,
        args: name === "place_order" ? {} : args,
        ok: !result.isError,
        summary: result.isError
          ? result.content[0].text
          : data.restaurants
            ? data.restaurants.length + " restaurants"
            : data.dishes
              ? data.dishes.length + " dishes"
              : (data.status ?? "₹" + data.total),
      });
      check(!result.isError, result.content[0].text);
      return data;
    };
    const result = await withDialogue(req.user, (ctx) =>
      turn(req.user, message, call, ctx),
    );
    for (const word of result.text.match(/\S+\s*/g) ?? []) {
      emit("text", word);
      if (process.env.FAST !== "1") await delay(22);
    }
    emit("done", result);
  } catch (e) {
    emit("error", errorText(e));
  } finally {
    busy.delete(req.user);
    res.end();
    await client?.close();
  }
});
app.use((e, req, res, next) => {
  if (res.headersSent) return next(e);
  res
    .status(e.status ?? (e instanceof z.ZodError ? 400 : 500))
    .json({ error: errorText(e) });
});
if (
  !process.env.VERCEL &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, "0.0.0.0", () => console.log("Twiggy listening on " + port));
}
