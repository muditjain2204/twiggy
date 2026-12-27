import { z } from "zod";
import restaurantsData from "@data/restaurants.json";
import dishesData from "@data/dishes.json";
import { cities, check, dietSchema, allergenList } from "./store";
import type {
  Diet,
  Dish,
  Profile,
  Restaurant,
  SearchRestaurantResult,
} from "./types";

// Project the trusted fields before any restaurant reaches an assistant.
export const restaurantSchema = z.object({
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

export const dishSchema = z.object({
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

const rawDishes = dishesData as Dish[];

export const places = new Map<string, Restaurant>(
  (restaurantsData as unknown[]).map((r) => {
    const parsed = restaurantSchema.parse(r);
    return [parsed.id, parsed];
  }),
);

export const foods = new Map<string, Dish>(rawDishes.map((d) => [d.id, d]));

const menus = new Map<string, Dish[]>(
  [...places.keys()].map((id) => [
    id,
    rawDishes.filter((d) => d.restaurant_id === id),
  ]),
);

export function travel(
  r: Pick<Restaurant, "lat" | "lng">,
  p: Pick<Profile, "city" | "lat" | "lng">,
): number {
  const [lat, lng] =
    p.lat === undefined || p.lng === undefined ? cities[p.city] : [p.lat, p.lng];
  const rad = Math.PI / 180;
  const a =
    Math.sin(((r.lat - lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(r.lat * rad) *
      Math.sin(((r.lng - lng) * rad) / 2) ** 2;
  return Math.ceil((2 * 6371 * Math.asin(Math.sqrt(a)) * 60) / 24);
}

export function allowed(d: Pick<Dish, "veg_type" | "jain_friendly">, mode: Diet): boolean {
  return (
    mode === "nonveg" ||
    (mode === "eggetarian"
      ? d.veg_type !== "nonveg"
      : d.veg_type === "veg" && (mode !== "jain" || d.jain_friendly))
  );
}

export function conflict(d: Dish, p: Pick<Profile, "diet" | "allergens">): string | undefined {
  if (!allowed(d, p.diet)) return `Incompatible with your ${p.diet} diet`;
  const hit = d.allergens.find((a) => (p.allergens as string[]).includes(a));
  if (hit) return `Blocked allergen: ${hit}`;
  return undefined;
}

export function eligible(id: string, p: Profile): Dish {
  const d = foods.get(id);
  check(d, "Dish not found", 404);
  const r = places.get(d.restaurant_id);
  check(r, "Restaurant not found", 404);
  check(r.city === p.city, "Outside your delivery city");
  check(r.is_open, "Restaurant is closed");
  const reason = conflict(d, p);
  check(!reason, reason ?? "Incompatible dish");
  return { ...d, eta_minutes: d.prep_minutes + travel(r, p) };
}

const num = z.number().nonnegative().optional();

export const filterFields = {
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
  diet: dietSchema.optional(),
  exclude_allergens: allergenList.optional(),
  max_price: num,
  min_price: num,
  max_eta_minutes: num,
  min_spice: num,
  max_spice: num,
};

export interface MenuFilters {
  dish_only?: boolean;
  query?: string;
  veg?: boolean;
  diet?: Diet;
  exclude_allergens?: string[];
  max_price?: number;
  min_price?: number;
  max_eta_minutes?: number;
  min_spice?: number;
  max_spice?: number;
}

export interface SearchFilters extends MenuFilters {
  city?: string;
  name?: string;
  cuisine?: string;
  min_rating?: number;
  open_only?: boolean;
  limit?: number;
}

const includes = (s: string, v?: string) =>
  !v || s.toLowerCase().includes(v.toLowerCase().trim());

export function menu(
  p: Profile,
  r: Restaurant | undefined,
  f: MenuFilters,
): Dish[] {
  check(r, "Restaurant not found", 404);
  check(p.city === r.city, "Outside your delivery city");
  const t = travel(r, p);
  return (menus.get(r.id) ?? [])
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

export function search(p: Profile, f: SearchFilters): SearchRestaurantResult[] {
  const results: SearchRestaurantResult[] = [];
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
    if (matches.length) {
      results.push({
        ...r,
        eta_minutes: Math.min(...matches.map((d) => d.eta_minutes)),
        min_price: Math.min(...matches.map((d) => d.price)),
        matches: matches.length,
        top_dish: matches[0],
      });
    }
  }
  return results
    .sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes)
    .slice(0, f.limit ?? 20);
}
