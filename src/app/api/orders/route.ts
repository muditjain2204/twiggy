import { errorResponse, jsonNoStore, requireAuth } from "@/lib/auth";
import { orders } from "@/lib/commerce";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    return jsonNoStore(await orders(auth.user));
  } catch (e) {
    return errorResponse(e);
  }
}
