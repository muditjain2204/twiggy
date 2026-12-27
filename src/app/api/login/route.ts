import { errorResponse, jsonNoStore, readJsonBody } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { authenticate, initialize } from "@/lib/store";

export async function POST(request: Request) {
  const rl = checkRateLimit(request, "auth", 40, 60_000);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many requests, please try again later." }, 429);
  }
  try {
    await initialize();
    const body = await readJsonBody(request);
    return jsonNoStore(await authenticate(body, false));
  } catch (e) {
    return errorResponse(e);
  }
}
