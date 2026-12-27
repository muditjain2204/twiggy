import { errorResponse, jsonNoStore, requireAuth } from "@/lib/auth";
import { stopGroup } from "@/lib/groups";
import { logout, reset } from "@/lib/store";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    await stopGroup(auth.user);
    await reset(auth.user);
    await logout(auth.token);
    return jsonNoStore({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
