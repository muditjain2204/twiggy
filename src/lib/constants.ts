import type { Allergen, City, Diet, OrderStatus } from "./types";

export const CITIES: readonly City[] = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
];

export const CITY_COORDS: Record<City, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};

export const DIET_LABELS: Record<Diet, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  nonveg: "Non-veg",
  eggetarian: "Eggetarian",
};

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  peanut: "Peanuts",
  tree_nut: "Tree nuts",
  dairy: "Dairy",
  egg: "Egg",
  soy: "Soy",
  gluten: "Gluten",
  shellfish: "Shellfish",
};

export const ORDER_STEPS: readonly Exclude<OrderStatus, "CANCELLED">[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: "Order placed",
  ACCEPTED: "Order accepted",
  PREPARING: "Preparing your food",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const CUISINES = [
  "North Indian",
  "South Indian",
  "Street Food",
  "Healthy",
  "Desserts",
  "Chinese",
  "Biryani",
  "Seafood",
] as const;

export const QUICK_PROMPTS = [
  { label: "Quick meal in 25 min", query: "Get me a meal in 25 minutes" },
  { label: "Show dosa options", query: "show me dosa options" },
  { label: "Suggest for now", query: "suggest something for now" },
  { label: "Mild & light", query: "Get me something light and mild under ₹300" },
] as const;

export const HERO_CARDS = [
  {
    title: "Something spicy",
    subtitle: "Under ₹300 · 30 min",
    query: "Order something spicy under ₹300 in 30 minutes",
    bgPosition: "0% 50%",
  },
  {
    title: "Under ₹300",
    subtitle: "Best-rated meal",
    query: "Get me a meal under ₹300",
    bgPosition: "50% 50%",
  },
  {
    title: "Sweet treats",
    subtitle: "Desserts under ₹150",
    query: "Get me a dessert under ₹150",
    bgPosition: "100% 50%",
  },
] as const;
