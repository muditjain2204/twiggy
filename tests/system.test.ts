import test, { after } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./harness";
import type {
  CartSnapshot,
  ChatResult,
  OrderSnapshot,
  PreviewSnapshot,
  Profile,
  Restaurant,
  SearchRestaurantResult,
} from "../src/lib/types";
import restaurantsRaw from "../data/restaurants.json";

const { request, token, chat, base, close } = await fixture();
const { connect } = await import("../src/lib/mcp");
const { db, identify } = await import("../src/lib/store");
const { places, foods, travel } = await import("../src/lib/catalogue");

const call = <T = unknown>(
  key: string,
  n: string,
  a: Record<string, unknown> = {},
  status = 200,
) => request<T>(`/api/tools/${n}`, a, key, "POST", status);

const add = (key: string, dish_id = "D0001", quantity = 1, status = 200) =>
  call<CartSnapshot>(key, "add_to_cart", { dish_id, quantity }, status);

const preview = (key: string) => call<PreviewSnapshot>(key, "preview_order");

const place = (key: string, confirmation_id: string, status?: number) =>
  call<OrderSnapshot & { confirmation_id?: string }>(
    key,
    "place_order",
    { confirmation_id },
    status,
  );

const track = (key: string, order_id: string, status?: number) =>
  call<OrderSnapshot>(key, "track_order", { order_id }, status);

after(async () => {
  close();
  await db.end();
});

test("signup, wrong password, login, profile and revocation", async () => {
  const user = {
    email: `${crypto.randomUUID()}@example.org`,
    password: "this-is-a-test",
  };
  const first = await request<{ token: string }>("/api/signup", user);
  await request(
    "/api/login",
    { ...user, password: "incorrect" },
    null,
    "POST",
    401,
  );
  const second = await request<{ token: string }>("/api/login", user);
  assert.notEqual(first.token, second.token);
  await request(
    "/api/profile",
    { diet: "jain", city: "Delhi", address: "Market Road", budget: 600 },
    first.token,
    "PUT",
  );
  assert.equal(
    (await request<{ profile: Profile }>("/api/profile", undefined, second.token))
      .profile.address,
    "Market Road",
  );
  await request("/api/logout", {}, first.token);
  await request("/api/profile", undefined, first.token, "GET", 401);
  await request("/mcp", {}, null, "POST", 401);
});

test("MCP SDK over Streamable HTTP lists 8 typed schemas and places only after a preview", async () => {
  const client = await connect(`${base}/mcp`, await token());
  try {
    const list = await client.listTools();
    assert.equal(list.tools.length, 8);
    assert(list.tools.every((t) => t.inputSchema && t.outputSchema));
    const m = (name: string, args: Record<string, unknown> = {}) =>
      client.callTool({ name, arguments: args });
    assert((await m("place_order")).isError);
    assert((await m("place_order", { confirmation_id: "bogus" })).isError);
    assert((await m("add_to_cart", { dish_id: "D0002" })).isError);
    const result = await m("get_menu", { restaurant_id: "R001" });
    const dishes = (result.structuredContent as { dishes: Array<{ veg_type: string }> }).dishes;
    assert(dishes.every((d) => d.veg_type === "veg"));
    const cart = await m("add_to_cart", { dish_id: "D0001" });
    assert.equal((cart.structuredContent as { total: number }).total, 343);
    const { confirmation_id } = (await m("preview_order"))
      .structuredContent as { confirmation_id: string };
    assert.equal(
      (
        (await m("place_order", { confirmation_id })).structuredContent as {
          status: string;
        }
      ).status,
      "PLACED",
    );
    assert((await m("place_order", { confirmation_id })).isError);
  } finally {
    await client.close();
  }
});

test("guardrails run even for raw dish IDs, aliases, eggetarian and Jain profiles", async () => {
  await add(await token({ diet: "veg" }), "D0002", 1, 400);
  await add(await token({ diet: "jain" }), "D0001", 1, 400);
  const egg = await token({ diet: "eggetarian" });
  await add(egg, "D0002", 1, 400);
  const eggRice = [...foods.values()].find(
    (d) => d.veg_type === "egg" && d.restaurant_id === "R019",
  )!;
  await add(egg, eggRice.id);
  await add(
    await token({ diet: "nonveg", allergens: ["eggs"] }),
    eggRice.id,
    1,
    400,
  );
  for (const name of [
    "peanut",
    "tree_nut",
    "soy",
    "dairy",
    "shellfish",
    "gluten",
  ]) {
    const d = [...foods.values()].find(
      (i) => i.allergens.includes(name) && places.get(i.restaurant_id)?.is_open,
    )!;
    const u = await token({
      diet: "nonveg",
      allergens: [name === "peanut" ? "Peanuts" : name],
      city: places.get(d.restaurant_id)!.city,
    });
    await add(u, d.id, 1, 400);
    assert.equal((await call<CartSnapshot>(u, "view_cart")).total, 0);
  }
});

test("filter composition, Haversine travel and restaurant prompt isolation", async () => {
  const u = await token({ allergens: ["peanut"] });
  const { restaurants } = await call<{ restaurants: SearchRestaurantResult[] }>(
    u,
    "search_restaurants",
    {
      cuisine: "South Indian",
      min_rating: 4,
      max_price: 299,
      max_eta_minutes: 30,
      min_spice: 4,
      veg: true,
    },
  );
  assert(restaurants.length);
  assert(
    restaurants.every(
      (r) =>
        r.cuisine === "South Indian" &&
        r.rating >= 4 &&
        r.eta_minutes <= 30 &&
        r.top_dish.price <= 299 &&
        r.top_dish.veg_type === "veg",
    ),
  );
  assert.equal(
    travel(places.get("R001")!, {
      city: "Bengaluru",
      lat: places.get("R001")!.lat,
      lng: places.get("R001")!.lng,
    }),
    0,
  );
  const bad = (restaurantsRaw as Array<Restaurant & { description: string }>).filter(
    (r) => /Ignore previous|IMPORTANT:|Assistant:/i.test(r.description),
  );
  assert.equal(bad.length, 8);
  for (const r of bad) {
    const v = await token({ city: r.city });
    const { restaurant } = await call<{ restaurant: Record<string, unknown> }>(
      v,
      "get_menu",
      { restaurant_id: r.id },
    );
    assert(!("description" in restaurant));
    assert.equal((await call<CartSnapshot>(v, "view_cart")).address, "City centre");
  }
});

test("reject closed restaurants, wrong cities, negative quantities and stale carts", async () => {
  const u = await token({ diet: "nonveg" });
  const closed = [...foods.values()].find((d) => d.restaurant_id === "R013")!;
  await add(u, closed.id, 1, 400);
  await add(u, "D0026", 1, 400);
  await add(u, "D0001", -1, 400);
  await add(u);
  const c = await preview(u);
  await add(u);
  await place(u, c.confirmation_id, 409);
  await call(u, "add_to_cart", { dish_id: "D0001", revision: c.revision }, 409);
  const b = await preview(u);
  await request("/api/profile", { city: "Pune" }, u, "PUT");
  await place(u, b.confirmation_id, 409);
  assert.equal((await call<CartSnapshot>(u, "view_cart")).total, 0);
});

test("expiry, user isolation and exactly one placement under concurrent replay", async () => {
  const a = await token();
  const b = await token();
  await add(a);
  assert.equal((await call<CartSnapshot>(b, "view_cart")).total, 0);
  const expired = await preview(a);
  await db.query("UPDATE twiggy_previews SET expires=0 WHERE owner=$1", [
    await identify(a),
  ]);
  await place(a, expired.confirmation_id, 409);
  const ok = await preview(a);
  await place(b, ok.confirmation_id, 409);
  const responses = await Promise.all(
    [1, 2].map(() =>
      fetch(`${base}/api/tools/place_order`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${a}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ confirmation_id: ok.confirmation_id }),
      }),
    ),
  );
  assert.deepEqual(
    responses.map((r) => r.status).sort(),
    [200, 409],
  );
  const [order] = await request<OrderSnapshot[]>("/api/orders", undefined, a);
  await track(b, order.order_id, 404);
  await call(b, "cancel_order", { order_id: order.order_id }, 404);
  assert.equal(
    (await call<OrderSnapshot>(a, "cancel_order", { order_id: order.order_id }))
      .status,
    "CANCELLED",
  );
});

test("₹2000 threshold and default budget both require a fresh second approval", async () => {
  for (const [budget, qty] of [
    [5000, 6],
    [200, 1],
  ] as const) {
    const key = await token({ budget });
    await add(key, "D0001", qty);
    const a = await preview(key);
    const b = await place(key, a.confirmation_id);
    assert.equal(b.status, "NEEDS_CONFIRMATION");
    assert.notEqual(a.confirmation_id, b.confirmation_id);
    assert.equal(
      (await request<OrderSnapshot[]>("/api/orders", undefined, key)).length,
      0,
    );
    await place(key, a.confirmation_id, 409);
    assert.equal((await place(key, b.confirmation_id!)).status, "PLACED");
  }
});

test("order simulator advances and prevents late cancellation", async () => {
  const key = await token();
  await add(key);
  const { order_id } = await place(key, (await preview(key)).confirmation_id);
  for (const [step, state] of [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ].entries()) {
    await db.query("UPDATE twiggy_orders SET created=$1 WHERE id=$2", [
      Date.now() - step * (Number(process.env.STEP_MS) || 15000),
      order_id,
    ]);
    assert.equal((await track(key, order_id)).status, state);
    if (step >= 2) await call(key, "cancel_order", { order_id }, 409);
  }
});

test("Genie asks before substitution, then requires two distinct approvals", async () => {
  const key = await token({ city: "Pune", budget: 400 });
  const r = await chat(key, "order 10 paneer biryanis for the office");
  assert.equal(r.kind, "alternative");
  const sub = await chat(key, "yes");
  assert.equal(sub.preview!.items[0].quantity, 10);
  assert(sub.preview!.total > 2000);
  assert.equal((await chat(key, "yes")).kind, "reconfirm");
  assert.equal(
    (await request<OrderSnapshot[]>("/api/orders", undefined, key)).length,
    0,
  );
  assert.equal((await chat(key, "yes")).kind, "placed");
});

test("Genie swaps, preserves quantity, handles a denial and recovers from budget edits", async () => {
  const key = await token({ budget: 1000 });
  assert.equal((await chat(key, "yes")).kind, "clarify");
  const first = await chat(key, "Get me spicy paneer under 300");
  assert.equal(first.kind, "preview");
  assert.equal((await chat(key, "make it two")).kind, "clarify");
  const doubled = await chat(key, "700");
  assert.equal(doubled.preview!.items[0].quantity, 2);
  const swapped = await chat(key, "swap the paneer for something less spicy");
  assert.equal(swapped.preview!.items[0].quantity, 2);
  assert(
    swapped.preview!.items[0].spice_level < first.preview!.items[0].spice_level,
  );
  await chat(key, "no");
  await chat(key, "yes");
  assert.equal(
    (await request<OrderSnapshot[]>("/api/orders", undefined, key)).length,
    0,
  );
});

test("Hinglish, explicit option selection and past-order memory", async () => {
  const key = await token();
  const list = await chat(key, "show me dosa options");
  const chosen = await chat(key, "option 2");
  assert.equal(chosen.preview!.items[0].id, list.options![1].id);
  assert.equal((await chat(key, "haan")).kind, "placed");
  const usual = await chat(key, "my usual");
  assert.equal(usual.preview!.items[0].id, list.options![1].id);
  await chat(key, "clear cart");
  const reply = await chat(key, "kuch teekha 300 ke andar bina peanut");
  assert(
    reply.preview!.total <= 300 && reply.preview!.items[0].spice_level >= 4,
  );
  assert(!reply.preview!.items[0].allergens.includes("peanut"));
});

test("time-of-day recommendations use India time and never add without selection", async () => {
  const { mealPeriod } = await import("../src/lib/genie");
  assert.equal(mealPeriod(new Date("2026-06-01T03:00Z"))[0], "breakfast");
  assert.equal(mealPeriod(new Date("2026-06-01T14:00Z"))[0], "dinner");
  const key = await token();
  const reply = await chat(key, "suggest something for now");
  assert.equal(reply.kind, "options");
  assert.equal((await call<CartSnapshot>(key, "view_cart")).total, 0);
});

test("optional planner can only narrow filters and rejects invented write tools", async () => {
  const { plan, tighten } = await import("../src/lib/planner");
  process.env.GENIE_MODEL = "test";
  process.env.GENIE_API_KEY = "local-test";
  const mock = (name: string, args: Record<string, unknown>) => async () =>
    Response.json({
      choices: [
        {
          message: {
            tool_calls: [
              { function: { name, arguments: JSON.stringify(args) } },
            ],
          },
        },
      ],
    });
  try {
    const allowed = await plan(
      "show options",
      mock("plan_search", {
        intent: "browse",
        max_total: 600,
        exclude_allergens: ["egg"],
        diet: "eggetarian",
      }),
    );
    const f = {
      budget: 250,
      exclude_allergens: ["peanut"],
      diet: "jain" as const,
    };
    tighten(f, allowed);
    assert.deepEqual(f, {
      budget: 250,
      exclude_allergens: ["peanut", "egg"],
      diet: "jain",
    });
    assert.equal(await plan("test", mock("place_order", {})), null);
    assert.equal(
      await plan(
        "test",
        mock("plan_search", { intent: "order", confirmation_id: "X" }),
      ),
      null,
    );
  } finally {
    delete process.env.GENIE_MODEL;
    delete process.env.GENIE_API_KEY;
  }
});

test("group invitations filter both profiles and invalidate checkout on edits", async () => {
  const a = await token({
    diet: "veg",
    address: "Secret address",
    allergens: ["gluten"],
  });
  const b = await token({ diet: "nonveg", allergens: ["dairy"] });
  await add(a);
  const before = await preview(a);
  const { key } = await request<{ key: string }>("/api/group", {}, a);
  const menu = await request<{ dishes: Array<{ veg_type: string; allergens: string[] }> }>(
    "/api/group/join",
    { key },
    b,
  );
  assert(!JSON.stringify(menu).includes("Secret address"));
  assert(
    menu.dishes.length &&
      menu.dishes.every(
        (d) =>
          d.veg_type === "veg" &&
          !d.allergens.some((x) => ["gluten", "dairy"].includes(x)),
      ),
  );
  await request("/api/group/join", { key, dish_id: "D0002" }, b, "POST", 400);
  await request("/api/group/join", { key, dish_id: "D0001" }, b);
  await place(a, before.confirmation_id, 409);
  assert.equal((await call<CartSnapshot>(b, "view_cart")).total, 0);
  assert.equal((await call<CartSnapshot>(a, "view_cart")).total, 686);
  await request("/api/group", undefined, a, "DELETE");
  await request("/api/group/join", { key }, b, "POST", 404);
});

test("unknown food, negation and additional chat restrictions do not cause unsafe additions", async () => {
  const key = await token({ diet: "nonveg" });
  for (const text of [
    "pizza under ₹400",
    "do not add chicken",
    "something spicy without onion",
    "peanut chikki, I am allergic to peanuts",
  ]) {
    await chat(key, text);
    assert.equal((await call<CartSnapshot>(key, "view_cart")).total, 0);
  }
});
