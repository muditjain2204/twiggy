import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  db,
  check,
  atomic,
  load,
  save,
  profileSchema,
  reset,
} from "./store.js";
import {
  eligible,
  filters,
  restaurant,
  places,
  dish,
  menu,
  search,
} from "./catalogue.js";

const amount = z.number().int().min(0).max(99);
const cartSchema = z.object({
  items: z.array(
    dish.extend({
      quantity: amount,
      restaurant_name: z.string(),
      subtotal: z.number(),
    }),
  ),
  total: z.number(),
  eta_minutes: z.number(),
  over_budget: z.boolean(),
  requires_extra_confirmation: z.boolean(),
  address: z.string(),
  city: z.string(),
  revision: z.number(),
});
const confirmation = cartSchema.extend({
  confirmation_id: z.string(),
  expires_at: z.string(),
  message: z.string(),
});
const states = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
const orderSchema = cartSchema.extend({
  order_id: z.string(),
  created_at: z.string(),
  status: z.enum([...states, "CANCELLED"]),
});
export function cart(u) {
  const items = Object.entries(u.cart).map(([id, quantity]) => {
    const d = eligible(id, u.profile);
    return {
      ...d,
      quantity,
      restaurant_name: places.get(d.restaurant_id).name,
      subtotal: d.price * quantity,
    };
  });
  const total = items.reduce((n, i) => n + i.subtotal, 0);
  return {
    items,
    total,
    eta_minutes: Math.max(0, ...items.map((i) => i.eta_minutes)),
    over_budget: total > u.profile.budget,
    requires_extra_confirmation: total > 2000 || total > u.profile.budget,
    address: u.profile.address,
    city: u.profile.city,
    revision: u.revision,
  };
}
export function updateProfile(id, input) {
  return atomic(async (tx) => {
    const u = await load(id, tx, true);
    u.profile = profileSchema.parse(input);
    for (const key of Object.keys(u.cart)) {
      try {
        eligible(key, u.profile);
      } catch (e) {
        if (!e.status) throw e;
        delete u.cart[key];
      }
    }
    await tx.query("DELETE FROM twiggy_invites WHERE owner=$1", [id]);
    await reset(id, tx);
    await save(u, tx);
    return u.profile;
  });
}
export async function add(
  u,
  { dish_id, quantity, mode, restaurant_id, replace_dish_id, revision },
  tx,
) {
  if (revision !== undefined)
    check(
      u.revision === revision,
      "Your cart changed. Please review it again.",
      409,
    );
  if (mode === "clear") {
    u.cart = {};
    await tx.query("DELETE FROM twiggy_invites WHERE owner=$1", [u.id]);
  } else {
    check(dish_id, "dish_id required");
    if (mode === "set" && quantity === 0) delete u.cart[dish_id];
    else {
      check(quantity > 0, "Quantity must be positive");
      const d = eligible(dish_id, u.profile);
      check(
        !restaurant_id || restaurant_id === d.restaurant_id,
        "Wrong restaurant for this dish",
      );
      if (replace_dish_id) {
        check(
          Object.hasOwn(u.cart, replace_dish_id),
          "Missing item to replace",
        );
        delete u.cart[replace_dish_id];
      }
      u.cart[dish_id] = amount.parse(
        (mode === "set" ? 0 : (u.cart[dish_id] ?? 0)) + quantity,
      );
    }
  }
  await save(u, tx);
  return cart(u);
}
async function preview(u, tx, second = false) {
  const snapshot = cart(u);
  check(snapshot.total > 0, "Your cart is empty");
  const code = randomUUID(),
    expires = Date.now() + 300000;
  await tx.query(
    "INSERT INTO twiggy_previews VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner) DO UPDATE SET code=excluded.code, revision=excluded.revision, expires=excluded.expires,extra=excluded.extra",
    [u.id, code, u.revision, expires, second],
  );
  return {
    ...snapshot,
    confirmation_id: code,
    expires_at: new Date(expires).toISOString(),
    message: second
      ? "Extra confirmation required. Ask again for explicit approval of ₹" +
        snapshot.total +
        " before using this new ID."
      : "Show the cart and ask for explicit approval before calling place_order.",
  };
}
function order(row) {
  check(row, "Order not found", 404);
  const step = Math.max(
    0,
    Math.floor(
      (Date.now() - row.created) / (Number(process.env.STEP_MS) || 15000),
    ),
  );
  return {
    ...row.snapshot,
    order_id: row.id,
    created_at: new Date(Number(row.created)).toISOString(),
    status: row.cancelled ? "CANCELLED" : states[Math.min(step, 4)],
  };
}
export async function orders(user) {
  return (
    await db.query(
      "SELECT * FROM twiggy_orders WHERE owner=$1 ORDER BY created DESC LIMIT 30",
      [user],
    )
  ).rows.map(order);
}
async function find(u, { order_id }, tx) {
  return order(
    (
      await tx.query("SELECT * FROM twiggy_orders WHERE owner=$1 AND id=$2", [
        u.id,
        order_id,
      ])
    ).rows[0],
  );
}
async function place(u, { confirmation_id }, tx) {
  const pending = (
    await tx.query(
      "SELECT * FROM twiggy_previews WHERE owner=$1 AND code=$2 AND revision=$3 AND expires>$4",
      [u.id, confirmation_id, u.revision, Date.now()],
    )
  ).rows[0];
  check(
    pending,
    "Invalid, expired or stale confirmation. Preview the cart again.",
    409,
  );
  const snapshot = cart(u);
  check(snapshot.total > 0, "Your cart is empty");
  if (snapshot.requires_extra_confirmation && !pending.extra)
    return { ...(await preview(u, tx, true)), status: "NEEDS_CONFIRMATION" };
  const order_id = randomUUID();
  await tx.query(
    "INSERT INTO twiggy_orders(id,owner,created,snapshot) VALUES ($1,$2,$3,$4)",
    [order_id, u.id, Date.now(), snapshot],
  );
  u.cart = {};
  await tx.query("DELETE FROM twiggy_invites WHERE owner=$1", [u.id]);
  await save(u, tx);
  return find(u, { order_id }, tx);
}
async function cancel(u, f, tx) {
  const item = await find(u, f, tx);
  check(
    ["PLACED", "ACCEPTED"].includes(item.status),
    "Cancellation is only available before preparation starts.",
    409,
  );
  await tx.query(
    "UPDATE twiggy_orders SET cancelled=true WHERE owner=$1 AND id=$2",
    [u.id, f.order_id],
  );
  return find(u, f, tx);
}
const str = z.string().trim().min(1).max(120);
const tool = (description, input, output, run) => ({
  description,
  input: z.object(input).strict(),
  output,
  run,
});
export const tools = {
  search_restaurants: tool(
    "Find matching restaurants in the delivery city. Prices in INR. ETA is prep plus travel. Results already respect profile restrictions.",
    {
      ...filters,
      city: str.optional(),
      name: str.optional(),
      cuisine: str.optional(),
      min_rating: z.number().min(0).max(5).optional(),
      open_only: z.boolean().default(true),
      limit: z.number().int().min(1).max(100).default(20),
    },
    z.object({
      restaurants: z.array(
        restaurant.extend({
          eta_minutes: z.number(),
          min_price: z.number(),
          matches: z.number(),
          top_dish: dish,
        }),
      ),
    }),
    (u, f) => ({ restaurants: search(u.profile, f) }),
  ),
  get_menu: tool(
    "Get a restaurant and its profile-compatible dishes. Check is_open before adding.",
    { restaurant_id: str, ...filters },
    z.object({ restaurant, dishes: z.array(dish) }),
    (u, f) => {
      const r = places.get(f.restaurant_id);
      return { restaurant: r, dishes: menu(u.profile, r, f) };
    },
  ),
  add_to_cart: tool(
    "Add a dish by dish_id. Use mode set for exact quantity (0 removes), clear empties cart. replace_dish_id swaps one line atomically. Invalidates approval.",
    {
      dish_id: str.optional(),
      quantity: amount.default(1),
      mode: z.enum(["add", "set", "clear"]).default("add"),
      restaurant_id: str.optional(),
      replace_dish_id: str.optional(),
      revision: z.number().int().optional(),
    },
    cartSchema,
    add,
  ),
  view_cart: tool(
    "Read your live cart, total and delivery estimate.",
    {},
    cartSchema,
    cart,
  ),
  preview_order: tool(
    "Get a five-minute, one-use confirmation_id. Show the preview and wait for explicit user approval.",
    {},
    confirmation,
    (u, _, tx) => preview(u, tx),
  ),
  place_order: tool(
    "Only after explicit approval. If NEEDS_CONFIRMATION, stop and ask again, then use the new confirmation_id.",
    { confirmation_id: str },
    cartSchema.extend({
      status: z.enum(["NEEDS_CONFIRMATION", ...states]),
      confirmation_id: str.optional(),
      expires_at: str.optional(),
      message: z.string().optional(),
      order_id: str.optional(),
      created_at: str.optional(),
    }),
    place,
  ),
  track_order: tool(
    "Get the current simulated delivery status of your order.",
    { order_id: str },
    orderSchema,
    find,
  ),
  cancel_order: tool(
    "Cancel your order before preparation begins.",
    { order_id: str },
    orderSchema,
    cancel,
  ),
};
export function execute(id, name, args) {
  check(Object.hasOwn(tools, name), "Unknown tool", 404);
  const t = tools[name];
  const input = t.input.parse(args);
  const run = async (tx, lock) =>
    t.output.parse(await t.run(await load(id, tx, lock), input, tx));
  if (
    ["search_restaurants", "get_menu", "view_cart", "track_order"].includes(
      name,
    )
  )
    return run(db, false);
  return atomic((tx) => run(tx, true));
}
