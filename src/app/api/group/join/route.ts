import {
  errorResponse,
  jsonNoStore,
  readJsonBody,
  requireAuth,
} from "@/lib/auth";
import { contribute } from "@/lib/groups";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  const rl = checkRateLimit(request, "group-join", 90, 60_000);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many requests, please try again later." }, 429);
  }
  try {
    const body = await readJsonBody(request);
    return jsonNoStore(await contribute(auth.user, body));
  } catch (e) {
    return errorResponse(e);
  }
}
