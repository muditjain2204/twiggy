export type City =
  | "Bengaluru"
  | "Mumbai"
  | "Delhi"
  | "Hyderabad"
  | "Chennai"
  | "Pune";

export type Diet = "veg" | "nonveg" | "jain" | "eggetarian";

export type VegType = "veg" | "nonveg" | "egg";

export type Allergen =
  | "peanut"
  | "tree_nut"
  | "dairy"
  | "egg"
  | "soy"
  | "gluten"
  | "shellfish";

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export interface Profile {
  diet: Diet;
  allergens: Allergen[];
  budget: number;
  city: City;
  address: string;
  lat?: number;
  lng?: number;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  lat: number;
  lng: number;
  rating: number;
  is_open: boolean;
  open_hours: string;
  price_band: number;
}

export interface RawRestaurant extends Restaurant {
  description?: string;
}

export interface Dish {
  id: string;
  name: string;
  restaurant_id: string;
  price: number;
  rating: number;
  veg_type: VegType;
  jain_friendly: boolean;
  allergens: string[];
  spice_level: number;
  prep_minutes: number;
  eta_minutes: number;
}

export interface SearchRestaurantResult extends Restaurant {
  eta_minutes: number;
  min_price: number;
  matches: number;
  top_dish: Dish;
}

export interface CartItem extends Dish {
  quantity: number;
  restaurant_name: string;
  subtotal: number;
}

export interface CartSnapshot {
  items: CartItem[];
  total: number;
  eta_minutes: number;
  over_budget: boolean;
  requires_extra_confirmation: boolean;
  address: string;
  city: string;
  revision: number;
}

export interface PreviewSnapshot extends CartSnapshot {
  confirmation_id: string;
  expires_at: string;
  message: string;
}

export interface OrderSnapshot extends CartSnapshot {
  order_id: string;
  created_at: string;
  status: OrderStatus;
}

export interface GroupDish {
  id: string;
  name: string;
  restaurant: string;
  price: number;
  allergens: string[];
  veg_type: VegType;
  rating: number;
}

export interface GroupJoinResponse {
  city?: string;
  dishes?: GroupDish[];
  added?: GroupDish;
}

export interface ToolTraceEvent {
  name: string;
  args: Record<string, unknown>;
  ok: boolean;
  summary: string;
}

export interface ChatResult {
  kind:
    | "clarify"
    | "preview"
    | "reconfirm"
    | "placed"
    | "declined"
    | "empty"
    | "track"
    | "refuse"
    | "alternative"
    | "options";
  text: string;
  preview?: CartSnapshot;
  total?: number;
  order?: OrderSnapshot;
  alternative?: Dish | null;
  options?: Dish[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "tracking";
  text: string;
  tools?: ToolTraceEvent[];
  result?: ChatResult;
  status?: OrderStatus;
  streaming?: boolean;
  actionsDismissed?: boolean;
  createdAt: number;
}

export interface UserRow {
  id: string;
  email: string | null;
  profile: Profile;
  cart: Record<string, number>;
  revision: number;
}

export interface DialogueConstraints {
  exclude_allergens: string[];
  diet?: Diet;
  veg?: boolean;
  budget?: number;
  max_eta_minutes?: number;
  min_spice?: number;
  max_spice?: number;
}

export interface DialoguePick {
  alternative?: boolean;
  options: Dish[];
  quantity: number;
  replace?: string;
  revision: number;
}

export interface DialogueContext {
  constraints: DialogueConstraints;
  code?: string;
  pick?: DialoguePick;
  pendingEdit?: {
    request: string;
    revision: number;
  };
  needsPreview?: boolean;
}

export interface StateEventPayload {
  orders: OrderSnapshot[];
  cart: CartSnapshot;
}

export type StreamStatus = "Connecting" | "Online" | "Reconnecting" | "Expired";
