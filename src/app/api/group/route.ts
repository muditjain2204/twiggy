import { errorResponse, jsonNoStore, requireAuth } from "@/lib/auth";
import { invite, stopGroup } from "@/lib/groups";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    return jsonNoStore(await invite(auth.user));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    await stopGroup(auth.user);
    return jsonNoStore({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
