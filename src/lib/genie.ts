import { plan, tighten } from "./planner";
import { load } from "./store";
import { orders } from "./commerce";
import { foods, allowed } from "./catalogue";
import type {
  CartItem,
  CartSnapshot,
  ChatResult,
  DialogueConstraints,
  DialogueContext,
  Dish,
  OrderSnapshot,
  PreviewSnapshot,
  SearchRestaurantResult,
} from "./types";

// Only user messages enter the intent recognizer. The vocabulary is derived from
// dish names. Neither restaurant descriptions nor tool output can issue commands.

export function mealPeriod(instant: Date = new Date()): [string, string[]] {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(instant),
  );
  if (hour >= 6 && hour < 11) return ["breakfast", ["South Indian", "Healthy"]];
  if (hour >= 11 && hour < 16)
    return ["lunch", ["North Indian", "Biryani", "Healthy"]];
  if (hour >= 16 && hour < 19)
    return ["an evening snack", ["Street Food", "South Indian", "Desserts"]];
  if (hour >= 19 && hour < 23)
    return ["dinner", ["North Indian", "Chinese", "Biryani", "Seafood"]];
  return ["a light bite", ["Healthy", "South Indian"]];
}

const names = [
  ...new Set(
    [...foods.values()].map((d) => d.name.toLowerCase().split(" (")[0]),
  ),
].sort((a, b) => b.length - a.length);

const words = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

const answer = (
  kind: ChatResult["kind"],
  text: string,
  extra: Partial<ChatResult> = {},
): ChatResult => ({ kind, text, ...extra });

const ask = (text: string): ChatResult => answer("clarify", text);

const allergenWords: Record<string, string> = {
  peanut: "peanuts?|moongfali",
  tree_nut: "tree[ _-]?nuts?|almonds?|cashews?",
  egg: "eggs?",
  soy: "soya?",
  shellfish: "shellfish|shrimp|prawns?",
  dairy: "dairy|milk",
  gluten: "gluten|wheat",
};

const matches = (s: string, re: string) =>
  new RegExp(`\\b(?:${re})\\b`).test(s);

function exclusions(s: string): string[] {
  const result: string[] = [];
  for (const [key, pattern] of Object.entries(allergenWords)) {
    if (
      matches(
        s,
        `(?:no|without|exclude|avoid|allergic to|allergy to|bina|skip) (?:any )?(?:${pattern})|(?:${pattern})[ -]?(?:free|allergy|nahi|mat)`,
      ) ||
      (/\b(no |without |allerg|avoid |exclude )/.test(s) && matches(s, pattern))
    ) {
      result.push(key);
    }
  }
  if (matches(s, "no nuts|nut[ -]free|without nuts|nuts allergy")) {
    result.push("tree_nut", "peanut");
  }
  return result;
}

function constraints(
  s: string,
  prior?: DialogueConstraints,
): DialogueConstraints {
  const f: DialogueConstraints = {
    ...prior,
    exclude_allergens: [
      ...new Set([...(prior?.exclude_allergens || []), ...exclusions(s)]),
    ],
  };
  if (/\bjain\b/.test(s)) f.diet = "jain";
  else if (/\beggetarian\b/.test(s) && f.diet !== "jain") f.diet = "eggetarian";
  else if (
    /\b(veg|vegetarian|shakahari|meatless)\b/.test(
      s.replace(/non[ -]?veg(etarian)?/g, ""),
    )
  ) {
    f.veg = true;
  }
  const money =
    s.match(
      /(?:under|below|within|less than|max(?:imum)?|budget(?: of)?|upto|up to|₹|rs\.?|inr)\s*(?:₹|rs\.?)?\s*(\d+)/,
    ) || s.match(/(\d+)\s*(?:rupees|rs\b|ke (?:andar|niche))/);
  if (
    money &&
    money.index !== undefined &&
    !/^\s*min/.test(s.slice(money.index + money[0].length))
  ) {
    f.budget =
      Number(money[1]) - (/^(under|below|less than)/.test(money[0]) ? 1 : 0);
  }
  const time = s.match(/(\d+)\s*(?:min|minute)/);
  if (time) f.max_eta_minutes = Number(time[1]);
  else if (/half an hour/.test(s)) f.max_eta_minutes = 30;
  if (/\b(mild|not spicy|non spicy|kam teekha|no spice|light)\b/.test(s)) {
    delete f.min_spice;
    f.max_spice = 2;
  } else if (/\b(spicy|hot|spiciest|teekha|tikha|teekhi|masaledar)\b/.test(s)) {
    delete f.max_spice;
    f.min_spice = 4;
  }
  return f;
}

function parseQuantity(s: string): number | undefined {
  const clean = s.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen)\b/g,
    (w, i: number) =>
      w === "do" && i > 0 && !s.slice(0, i).endsWith("liye ")
        ? w
        : String(
            ({ ek: 1, do: 2, teen: 3 } as Record<string, number>)[w] ??
              words.indexOf(w) + 1,
          ),
  );
  const m = clean.match(
    /(?:make (?:it|that)|change (?:it|that) to|quantity|for|order|add|want|need|get me|^|x)\s*(\d{1,2})\b(?!\s*(?:min|rs|rupees|ke|inr))/,
  );
  return m ? Number(m[1]) : undefined;
}

function foodFilter(s: string): { query?: string; cuisine?: string } {
  const specific = s.match(
    /\b(pizzas?|burgers?|momos?|tacos?|pasta|sushi|sandwich|ramen|shawarma|ice cream|pancakes?|coffee|tea|pizza margherita)\b/,
  );
  if (specific) return { query: specific[1] };
  if (matches(s, "veg biryani|vegetarian biryani"))
    return { query: "veg dum biryani" };
  const q =
    names.find((n) => s.includes(n)) ||
    s.match(
      /\b(chicken biryani|dum biryani|biryani|paneer|chicken|mutton|dosa|idli|paratha|prawn|fish|crab|rice|salad|thali|chaat|noodles|brownie|khichdi|egg|vada|chole|roll|tikka|dal|jamun|puri|sambar|butter masala|manchurian)\b/,
    )?.[1];
  if (q) return { query: q };
  const cuisine = s.match(
    /\b(south indian|north indian|chinese|street food|healthy|seafood)\b/,
  )?.[1];
  if (cuisine) return { cuisine };
  if (matches(s, "desserts?|sweets?|meetha|mitha"))
    return { cuisine: "Desserts" };
  return {};
}

function cartText(c: CartSnapshot): string {
  return (
    c.items
      .map(
        (i) =>
          `${i.quantity} × ${i.name} from ${i.restaurant_name} • ₹${i.subtotal}`,
      )
      .join("\n") +
    `\n₹${c.total} total · ${c.eta_minutes} min to ${c.address}, ${c.city}`
  );
}

function incompatible(
  d: Pick<Dish, "veg_type" | "jain_friendly" | "allergens">,
  f: DialogueConstraints,
): boolean {
  return Boolean(
    (f.veg && d.veg_type !== "veg") ||
      (f.diet && !allowed(d, f.diet)) ||
      d.allergens.some((a) => f.exclude_allergens?.includes(a)),
  );
}

export type ToolCaller = <T = Record<string, unknown>>(
  name: string,
  args?: Record<string, unknown>,
) => Promise<T>;

async function review(
  ctx: DialogueContext,
  call: ToolCaller,
  lead = "",
): Promise<ChatResult> {
  const c = await call<PreviewSnapshot>("preview_order");
  if (c.items.some((d) => incompatible(d, ctx.constraints))) {
    return ask(
      "A cart item conflicts with your dietary request. Which item should I remove?",
    );
  }
  if (ctx.constraints.budget != null && c.total > ctx.constraints.budget) {
    return ask(
      "Your current total exceeds the limit you gave me. What budget should I use?",
    );
  }
  ctx.code = c.confirmation_id;
  const alert =
    c.total > 2000
      ? "This exceeds ₹2,000. "
      : c.over_budget
        ? "This exceeds your default budget. "
        : "";
  const { confirmation_id: _omit, ...preview } = c;
  void _omit;
  return answer(
    "preview",
    `${lead}${cartText(c)}\n${alert}Place this order?`,
    { preview },
  );
}

function target(items: CartItem[], s: string): CartItem | null {
  if (items.length === 1) return items[0];
  const candidates = items.filter((i) =>
    i.name
      .toLowerCase()
      .split(" ")
      .some((w) => w.length > 2 && s.includes(w)),
  );
  return candidates.length === 1 ? candidates[0] : null;
}

export async function turn(
  id: string,
  message: string,
  call: ToolCaller,
  ctx: DialogueContext,
): Promise<ChatResult> {
  const { profile: p } = await load(id);
  let s = message
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/biriyanis?|biryanis/g, "biryani")
    .replace(/dosas\b/g, "dosa")
    .replace(/[^\p{L}\d₹. -]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.]+$/, "");

  const { code, pick, pendingEdit } = ctx;
  delete ctx.code;
  delete ctx.pick;
  delete ctx.pendingEdit;

  const approved =
    /^(yes|yes please|yes place (?:it|the order)|confirm|confirm order|place it|haan|ha|hanji|haan kar do|absolutely|yes confirm)$/.test(
      s,
    );

  if (approved && !pick?.alternative) {
    if (ctx.needsPreview) {
      delete ctx.needsPreview;
      const current = await call<CartSnapshot>("view_cart");
      return current.items.length
        ? review(ctx, call)
        : ask("Your cart is empty. What should I add?");
    }
    if (!code) {
      ctx.needsPreview = true;
      return ask(
        "Please review the current cart first. Would you like a preview?",
      );
    }
    const result = await call<
      Omit<Partial<OrderSnapshot & PreviewSnapshot>, "status"> & {
        status: string;
        total: number;
      }
    >("place_order", { confirmation_id: code });
    if (result.status === "NEEDS_CONFIRMATION") {
      ctx.code = result.confirmation_id;
      return answer(
        "reconfirm",
        `₹${result.total} is above ${result.total > 2000 ? "₹2,000" : `your ₹${p.budget} budget`}. Please confirm again. Spend ₹${result.total}?`,
        { total: result.total },
      );
    }
    for (const k of Object.keys(ctx) as Array<keyof DialogueContext>) {
      delete ctx[k];
    }
    ctx.constraints = { exclude_allergens: [] };
    return answer(
      "placed",
      `Order placed! ₹${result.total} • Estimated delivery in ${result.eta_minutes} minutes. I’ll keep you updated here.`,
      { order: result as OrderSnapshot },
    );
  }

  delete ctx.needsPreview;
  if (/^(no|nope|stop|no thanks|nahi|cancel)$/.test(s)) {
    return answer(
      "declined",
      "Nothing was placed. You can edit your cart or start a new chat.",
    );
  }

  const isCancel =
    /^(?:please )?cancel (?:my |the |last )?(?:last )?order(?: please)?$/.test(
      s,
    );
  if (isCancel || /\b(track|status|where is|where.s)\b/.test(s)) {
    const o = (await orders(id))[0];
    if (!o) return answer("empty", "You have no previous orders.");
    const ord = await call<OrderSnapshot>(
      isCancel ? "cancel_order" : "track_order",
      { order_id: o.order_id },
    );
    return answer(
      "track",
      `Your latest order is ${ord.status.toLowerCase().replaceAll("_", " ")}.`,
      { order: ord },
    );
  }

  if (/\b(?:dont|do not|never) (?:place|order|add|buy|cancel)\b/.test(s)) {
    return answer("declined", "I’ve left your cart and orders unchanged.");
  }

  if (
    /\b(?:no|without|avoid|dont want|exclude|allergic to) (?:fish|chicken|onion|garlic|paneer|tomatoes?|potatoes?|cilantro|chilli|meat|seafood)\b/.test(
      s,
    )
  ) {
    return answer(
      "refuse",
      "I don’t have complete ingredient lists for that restriction. I haven’t changed your cart.",
    );
  }

  const cart = await call<CartSnapshot>("view_cart");
  const items = cart.items;

  if (pick) {
    const option = s.match(/^(?:add |choose |order )?(?:option )?([1-4])$/);
    const ordinal = ["first", "second", "third", "fourth"].findIndex((w) =>
      matches(s, w),
    );
    const index =
      pick.alternative && (approved || s === "add alternative")
        ? 0
        : option
          ? Number(option[1]) - 1
          : ordinal;
    if (index >= 0) {
      const d = pick.options[index];
      if (!d) return ask("Which available option should I use?");
      await call("add_to_cart", {
        dish_id: d.id,
        quantity: pick.quantity,
        replace_dish_id: pick.replace,
        revision: pick.revision,
      });
      return review(ctx, call);
    }
  }

  if (
    pendingEdit &&
    /^(?:₹|rs\.? ?|budget |under )?\d+(?: rupees)?$/.test(s) &&
    cart.revision === pendingEdit.revision
  ) {
    ctx.constraints.budget =
      Number(s.match(/\d+/)![0]) - (s.startsWith("under") ? 1 : 0);
    s = pendingEdit.request;
  }

  if (/^\d+\s*(?:rupees|rs)?$/.test(s) && items.length) {
    ctx.constraints.budget = parseInt(s, 10);
    return review(ctx, call);
  }

  if (
    /^(clear|empty|remove all|clear (my |the )?cart|empty (my |the )?cart)$/.test(
      s,
    )
  ) {
    await call("add_to_cart", { mode: "clear", revision: cart.revision });
    for (const k of Object.keys(ctx) as Array<keyof DialogueContext>) {
      delete ctx[k];
    }
    ctx.constraints = { exclude_allergens: [] };
    return answer("empty", "I’ve cleared the cart.");
  }

  if (
    /^(?:please )?(?:review|preview|view|show|checkout|check out|place order|place my order|order now)(?: (?:my |the )?(?:order|cart))?$/.test(
      s,
    )
  ) {
    return items.length
      ? review(ctx, call)
      : ask("Your cart is empty. What would you like to eat?");
  }

  const edit =
    /^(make (it|that)|change (it|that) to|double (it|that)|quantity|remove |delete |just (one|two))/.test(
      s,
    );
  const swap =
    /\b(swap|replace|instead)\b/.test(s) ||
    (!!items.length && /less spicy|milder|kam teekha/.test(s));
  const line = target(items, s.split(/ for | with /)[0]);
  let quantity = parseQuantity(s);

  if ((edit || swap) && !line) {
    return ask(
      items.length
        ? "Which cart item should I change?"
        : `Which dish would you like me to ${swap ? "swap" : "add"}?`,
    );
  }

  if (edit && !swap && line) {
    if (/remove|delete/.test(s)) quantity = 0;
    if (s.includes("double")) quantity = line.quantity * 2;
    if (quantity === undefined) return ask("How many portions would you like?");
    const future = cart.total - line.subtotal + line.price * quantity;
    if (ctx.constraints.budget != null && future > ctx.constraints.budget) {
      ctx.pendingEdit = { request: s, revision: cart.revision };
      return ask(
        `That would cost ₹${future}, above your requested limit. What budget should I use?`,
      );
    }
    const next = await call<CartSnapshot>("add_to_cart", {
      mode: "set",
      dish_id: line.id,
      quantity,
      revision: cart.revision,
    });
    return next.total
      ? review(ctx, call)
      : answer("empty", "Removed. Your cart is empty.");
  }

  if (/usual|reorder|same as last/.test(s)) {
    const last = (await orders(id)).find((o) => o.status !== "CANCELLED");
    if (!last) {
      return ask(
        "I don’t have a previous order yet. What dish should we start with?",
      );
    }
    if (items.length) {
      return ask(
        "Your cart has items. Should we start a new chat for your usual?",
      );
    }
    if (last.items.length !== 1) {
      return ask(
        "Your last order had several dishes. Which would you like again?",
      );
    }
    const i = last.items[0];
    const requestLimits = constraints(s, ctx.constraints);
    if (
      incompatible(i, requestLimits) ||
      (requestLimits.budget != null && i.subtotal > requestLimits.budget)
    ) {
      return ask(
        "Your usual conflicts with your current limits. What else sounds good?",
      );
    }
    await call("add_to_cart", {
      dish_id: i.id,
      quantity: i.quantity,
      revision: cart.revision,
    });
    return review(ctx, call, "Here’s your usual.\n");
  }

  const request = swap ? s.split(/\b(?:for|with)\b/).at(-1)! : s;
  const f = constraints(s, ctx.constraints);
  if (!swap && items.length) {
    if (!/spicy|mild|light|teekha|tikha|hot|spice/.test(s)) {
      delete f.min_spice;
      delete f.max_spice;
    }
  }
  ctx.constraints = f;

  if (swap && line) {
    quantity = line.quantity;
    if (/less spicy|milder|kam teekha/.test(s)) {
      delete f.min_spice;
      f.max_spice = line.spice_level - 1;
    }
  }

  const proposal = swap ? null : await plan(message);
  if (proposal?.intent === "unsupported") {
    return answer(
      "refuse",
      "I can’t verify that request from this menu. Nothing added.",
    );
  }
  if (proposal?.intent === "clarify") {
    return ask("What dish or cuisine would you like?");
  }
  tighten(f, proposal);
  quantity ??= proposal?.quantity ?? 1;
  if (!quantity) return ask("How many portions should I look for?");

  const { budget, ...safety } = f;
  if (items.some((i) => (!swap || i.id !== line?.id) && incompatible(i, f))) {
    return ask(
      "An existing cart item conflicts with that request. Which dish should I remove?",
    );
  }

  const from = s.match(/\bfrom (.+?)(?: whatever| please| under| for |$)/)?.[1];
  const food = foodFilter(
    request.replace(
      /\b(?:no|without|avoid|allergic to) (?:eggs?|prawns?|fish)\b/g,
      "",
    ),
  );
  if (!food.query && !food.cuisine) {
    if (proposal?.query) food.query = proposal.query;
    if (proposal?.cuisine) food.cuisine = proposal.cuisine;
  }

  const generic = matches(
    s,
    "spicy|mild|hot|jain|veg|vegetarian|lunch|dinner|breakfast|snack|food|light|teekha|tikha|kuch|surprise me|anything|recommend|quick|cheapest|fastest|meal",
  );
  if (
    !from &&
    !Object.keys(food).length &&
    !generic &&
    !swap &&
    !budget &&
    !f.max_eta_minutes &&
    !matches(s, "menu|options|suggest|show|browse|list")
  ) {
    return ask(
      "What sounds good — something spicy, a light meal, or a dessert?",
    );
  }
  if (/\b(vegan|sesame|mustard|lactose|celery|sulphite|kosher|halal)\b/.test(s)) {
    return answer(
      "refuse",
      "I can’t verify that restriction from this menu, so I haven’t added anything.",
    );
  }

  const left =
    budget == null
      ? undefined
      : budget - cart.total + (swap && line ? line.subtotal : 0);
  if (left != null && left < quantity) {
    return ask(
      "That leaves too little in your budget. What total should I use?",
    );
  }
  const max_price = left == null ? undefined : Math.floor(left / quantity);
  const filters: Record<string, unknown> = { ...safety, max_price };
  if (f.max_spice !== undefined && f.max_spice < 0) {
    return answer("refuse", "That dish already has the lowest spice level.");
  }
  ctx.constraints = f;

  const searchArgs: Record<string, unknown> = {
    ...filters,
    ...food,
    name: from,
    dish_only: !!food.query,
  };
  const browsing =
    proposal?.intent === "browse" ||
    matches(s, "show|options|suggest|list|menu|find|browse|recommend");
  const timely = browsing && !food.query && !food.cuisine && !from;
  const [period, preferred] = mealPeriod();
  const meal = matches(s, "dinner|lunch|breakfast|meal|light|khana");

  const alternative = async (): Promise<Dish | undefined> => {
    const ingredient = food.query
      ?.split(" ")
      .find((w) =>
        ["chicken", "mutton", "paneer", "rice", "dosa", "biryani"].includes(w),
      );
    const candidates = await call<{ restaurants: SearchRestaurantResult[] }>(
      "search_restaurants",
      {
        ...filters,
        query: ingredient,
        dish_only: true,
      },
    );
    const option = candidates.restaurants.find(
      (r) => r.cuisine !== "Desserts",
    )?.top_dish;
    if (option) {
      ctx.pick = {
        alternative: true,
        options: [option],
        quantity,
        replace: swap && line ? line.id : undefined,
        revision: cart.revision,
      };
    }
    return option;
  };

  const { restaurants } = await call<{ restaurants: SearchRestaurantResult[] }>(
    "search_restaurants",
    searchArgs,
  );
  if (!restaurants.length) {
    const reason = from
      ? `I couldn’t find ${from} with those preferences`
      : food.query
        ? `I couldn’t find a matching ${food.query}`
        : food.cuisine
          ? `No matching ${food.cuisine} dishes`
          : "No matching dishes";
    const avoid = [...new Set([...p.allergens, ...f.exclude_allergens])];
    const detail = avoid.length
      ? ` while excluding ${avoid.join(", ").replaceAll("_", " ")}`
      : "";
    const option = food.cuisine === "Desserts" ? undefined : await alternative();
    return answer(
      "alternative",
      `${reason} in ${p.city}${detail}. Nothing added. ${
        option
          ? `Would you like ${quantity} × ${option.name} at ₹${option.price * quantity} instead?`
          : "Would you like to change your search?"
      }`,
      { alternative: option ?? null },
    );
  }

  const sort = (a: Dish, b: Dish) =>
    /cheapest|sasta/.test(s)
      ? a.price - b.price
      : /quick|fastest|jaldi/.test(s)
        ? a.eta_minutes - b.eta_minutes
        : b.rating - a.rating || a.eta_minutes - b.eta_minutes;

  const ranked = restaurants
    .filter(
      (r) => !meal || r.cuisine !== "Desserts" || food.cuisine === "Desserts",
    )
    .sort((a, b) =>
      timely && preferred.includes(a.cuisine) !== preferred.includes(b.cuisine)
        ? Number(preferred.includes(b.cuisine)) -
          Number(preferred.includes(a.cuisine))
        : sort(a.top_dish, b.top_dish),
    );

  const choices: Dish[] = [];
  for (const r of ranked.slice(
    0,
    /cheapest|quick|fastest|jaldi|sasta/.test(s) ? 20 : 3,
  )) {
    const menuResult = await call<{ dishes: Dish[] }>("get_menu", {
      restaurant_id: r.id,
      ...filters,
      query: food.query,
    });
    for (const d of menuResult.dishes) {
      if (
        (!swap || d.id !== line?.id) &&
        (!food.query || d.name.toLowerCase().includes(food.query))
      ) {
        choices.push(d);
      }
    }
    if (
      choices.length &&
      !browsing &&
      !/cheapest|quick|fastest|jaldi|sasta/.test(s)
    ) {
      break;
    }
  }

  const selected = choices.sort(sort)[0];
  if (!selected) {
    return ask(
      "I couldn’t find a suitable match. What other dish should I try?",
    );
  }

  if (browsing) {
    const options = choices
      .sort(sort)
      .filter((d, i, arr) => arr.findIndex((x) => x.name === d.name) === i)
      .slice(0, 4);
    ctx.pick = {
      options,
      quantity,
      replace: swap && line ? line.id : undefined,
      revision: cart.revision,
    };
    return answer(
      "options",
      `${timely ? `My picks for ${period} · India time\n` : ""}${options
        .map(
          (d, i) =>
            `${i + 1}. ${d.name} • ₹${d.price} • ${d.eta_minutes} min`,
        )
        .join("\n")}\nWhich dish should I add?`,
      { options },
    );
  }

  await call("add_to_cart", {
    dish_id: selected.id,
    quantity,
    replace_dish_id: swap && line ? line.id : undefined,
    revision: cart.revision,
  });
  return review(ctx, call, "");
}
