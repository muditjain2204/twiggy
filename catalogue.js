import { z } from "zod";
import restaurants from "./data/restaurants.json" with { type: "json" };
import dishes from "./data/dishes.json" with { type: "json" };
import { cities, check, diet, allergenList } from "./store.js";

// Project the trusted fields before any restaurant reaches an assistant.
export const restaurant = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  is_open: z.boolean(),
  open_hours: z.string(),
  price_band: z.number(),
});
export const dish = z.object({
  id: z.string(),
  name: z.string(),
  restaurant_id: z.string(),
  price: z.number(),
  rating: z.number(),
  veg_type: z.enum(["veg", "nonveg", "egg"]),
  jain_friendly: z.boolean(),
  allergens: z.array(z.string()),
  spice_level: z.number(),
  prep_minutes: z.number(),
  eta_minutes: z.number(),
});
export const places = new Map(
  restaurants.map((r) => [r.id, restaurant.parse(r)]),
);
export const foods = new Map(dishes.map((d) => [d.id, d]));
const menus = new Map(
  restaurants.map((r) => [
    r.id,
    dishes.filter((d) => d.restaurant_id === r.id),
  ]),
);
export function travel(r, p) {
  const [lat, lng] = p.lat === undefined ? cities[p.city] : [p.lat, p.lng];
  const rad = Math.PI / 180;
  const a =
    Math.sin(((r.lat - lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(r.lat * rad) *
      Math.sin(((r.lng - lng) * rad) / 2) ** 2;
  return Math.ceil((2 * 6371 * Math.asin(Math.sqrt(a)) * 60) / 24);
}
export function allowed(d, mode) {
  return (
    mode === "nonveg" ||
    (mode === "eggetarian"
      ? d.veg_type !== "nonveg"
      : d.veg_type === "veg" && (mode !== "jain" || d.jain_friendly))
  );
}
export function conflict(d, p) {
  if (!allowed(d, p.diet)) return "Incompatible with your " + p.diet + " diet";
  const hit = d.allergens.find((a) => p.allergens.includes(a));
  if (hit) return "Blocked allergen: " + hit;
}
export function eligible(id, p) {
  const d = foods.get(id);
  check(d, "Dish not found", 404);
  const r = places.get(d.restaurant_id);
  check(r.city === p.city, "Outside your delivery city");
  check(r.is_open, "Restaurant is closed");
  const reason = conflict(d, p);
  check(!reason, reason);
  return { ...d, eta_minutes: d.prep_minutes + travel(r, p) };
}
const num = z.number().nonnegative().optional();
export const filters = {
  dish_only: z
    .boolean()
    .optional()
    .describe("Only match query against dish names"),
  query: z
    .string()
    .max(100)
    .optional()
    .describe("Dish, restaurant or cuisine substring"),
  veg: z.boolean().optional().describe("true restricts to veg"),
  diet: diet.optional(),
  exclude_allergens: allergenList.optional(),
  max_price: num,
  min_price: num,
  max_eta_minutes: num,
  min_spice: num,
  max_spice: num,
};
const includes = (s, v) =>
  !v || s.toLowerCase().includes(v.toLowerCase().trim());
export function menu(p, r, f) {
  check(r, "Restaurant not found", 404);
  check(p.city === r.city, "Outside your delivery city");
  const t = travel(r, p);
  return menus
    .get(r.id)
    .filter(
      (d) =>
        !conflict(d, p) &&
        (!f.veg || d.veg_type === "veg") &&
        (!f.diet || allowed(d, f.diet)) &&
        !d.allergens.some((a) => f.exclude_allergens?.includes(a)) &&
        d.price >= (f.min_price ?? 0) &&
        d.price <= (f.max_price ?? Infinity) &&
        d.prep_minutes + t <= (f.max_eta_minutes ?? Infinity) &&
        d.spice_level >= (f.min_spice ?? 0) &&
        d.spice_level <= (f.max_spice ?? 5) &&
        includes(
          f.dish_only ? d.name : [d.name, r.name, r.cuisine].join(" "),
          f.query,
        ),
    )
    .map((d) => ({ ...d, eta_minutes: d.prep_minutes + t }))
    .sort((a, b) => b.rating - a.rating || a.price - b.price);
}
export function search(p, f) {
  const results = [];
  for (const r of places.values()) {
    if (
      r.city !== p.city ||
      !includes(r.city, f.city) ||
      !includes(r.cuisine, f.cuisine) ||
      !includes(r.name, f.name) ||
      r.rating < (f.min_rating ?? 0) ||
      (f.open_only && !r.is_open)
    )
      continue;
    const matches = menu(p, r, f);
    if (matches.length)
      results.push({
        ...r,
        eta_minutes: Math.min(...matches.map((d) => d.eta_minutes)),
        min_price: Math.min(...matches.map((d) => d.price)),
        matches: matches.length,
        top_dish: matches[0],
      });
  }
  return results
    .sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes)
    .slice(0, f.limit);
}
