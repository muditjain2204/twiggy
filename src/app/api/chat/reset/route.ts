import {
  busyUsers,
  errorResponse,
  jsonNoStore,
  requireAuth,
} from "@/lib/auth";
import { stopGroup } from "@/lib/groups";
import { check, reset } from "@/lib/store";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    check(!busyUsers.has(auth.user), "Wait for the current reply", 409);
    await stopGroup(auth.user);
    await reset(auth.user);
    return jsonNoStore({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
