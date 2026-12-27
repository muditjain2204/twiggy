import type {
  CartSnapshot,
  ChatResult,
  GroupJoinResponse,
  OrderSnapshot,
  Profile,
  SearchRestaurantResult,
  StateEventPayload,
  ToolTraceEvent,
  Dish,
} from "./types";

export interface ApiError extends Error {
  status?: number;
}

export async function apiRequest<T>(
  path: string,
  token: string | null,
  options: {
    body?: unknown;
    method?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const { body, method, signal } = options;
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (token) headers.authorization = `Bearer ${token}`;

  const res = await fetch(`/api/${path}`, {
    method: method ?? (body !== undefined ? "POST" : "GET"),
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { error?: string };
    const err: ApiError = new Error(problem.error || "Connection failed");
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export async function readSseStream(
  res: Response,
  onEvent: (type: string, data: unknown) => void,
): Promise<void> {
  if (!res.body) return;
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const blocks = (pending + value).split("\n\n");
      pending = blocks.pop() ?? "";
      for (const block of blocks) {
        if (block.startsWith("data: ")) {
          const parsed = JSON.parse(block.slice(6)) as {
            type: string;
            data: unknown;
          };
          onEvent(parsed.type, parsed.data);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function streamChat(
  token: string,
  message: string,
  handlers: {
    onTool: (tool: ToolTraceEvent) => void;
    onText: (chunk: string) => void;
    onDone: (result: ChatResult) => void;
    onError: (msg: string) => void;
  },
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ message }),
    signal,
  });

  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { error?: string };
    const err: ApiError = new Error(problem.error || "Connection failed");
    err.status = res.status;
    throw err;
  }

  await readSseStream(res, (type, data) => {
    if (type === "tool") handlers.onTool(data as ToolTraceEvent);
    else if (type === "text") handlers.onText(data as string);
    else if (type === "done") handlers.onDone(data as ChatResult);
    else if (type === "error") handlers.onError(data as string);
  });
}

export async function fetchEventsStream(
  token: string,
  signal: AbortSignal,
  onState: (state: StateEventPayload) => void,
): Promise<void> {
  const res = await fetch("/api/events", {
    method: "GET",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    signal,
  });
  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { error?: string };
    const err: ApiError = new Error(problem.error || "Connection failed");
    err.status = res.status;
    throw err;
  }
  await readSseStream(res, (type, data) => {
    if (type === "state") onState(data as StateEventPayload);
  });
}

export const clientApi = {
  createGuestToken: () =>
    apiRequest<{ token: string }>("eval/token", null, {
      body: {
        city: "Bengaluru",
        diet: "veg",
        budget: 500,
        allergens: ["peanut"],
      },
    }),
  getProfile: (token: string) =>
    apiRequest<{ email: string | null; profile: Profile }>("profile", token),
  updateProfile: (token: string, profile: Record<string, unknown>) =>
    apiRequest<{ profile: Profile }>("profile", token, {
      method: "PUT",
      body: profile,
    }),
  auth: (
    kind: "login" | "signup",
    body: { email: string; password: string; profile?: Profile },
  ) => apiRequest<{ token: string }>(kind, null, { body }),
  logout: (token: string) =>
    apiRequest<{ ok: boolean }>("logout", token, { body: {} }),
  getOrders: (token: string) => apiRequest<OrderSnapshot[]>("orders", token),
  viewCart: (token: string) =>
    apiRequest<CartSnapshot>("tools/view_cart", token, { body: {} }),
  addToCart: (
    token: string,
    args: {
      dish_id?: string;
      quantity?: number;
      mode?: "add" | "set" | "clear";
      revision?: number;
    },
  ) => apiRequest<CartSnapshot>("tools/add_to_cart", token, { body: args }),
  searchRestaurants: (
    token: string,
    args: Record<string, unknown>,
  ) =>
    apiRequest<{ restaurants: SearchRestaurantResult[] }>(
      "tools/search_restaurants",
      token,
      { body: args },
    ),
  getMenu: (token: string, restaurant_id: string, query?: string) =>
    apiRequest<{ dishes: Dish[] }>("tools/get_menu", token, {
      body: { restaurant_id, ...(query ? { query } : {}) },
    }),
  cancelOrder: (token: string, order_id: string) =>
    apiRequest<OrderSnapshot>("tools/cancel_order", token, {
      body: { order_id },
    }),
  resetChat: (token: string) =>
    apiRequest<{ ok: boolean }>("chat/reset", token, { body: {} }),
  createGroup: (token: string) =>
    apiRequest<{ key: string; expires: number }>("group", token, { body: {} }),
  stopGroup: (token: string) =>
    apiRequest<{ ok: boolean }>("group", token, { method: "DELETE" }),
  joinGroup: (
    token: string,
    body: { key: string; query?: string; dish_id?: string },
  ) => apiRequest<GroupJoinResponse>("group/join", token, { body }),
};
