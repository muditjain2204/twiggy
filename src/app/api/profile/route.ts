import {
  errorResponse,
  jsonNoStore,
  readJsonBody,
  requireAuth,
} from "@/lib/auth";
import { updateProfile } from "@/lib/commerce";
import { load } from "@/lib/store";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    const { email, profile } = await load(auth.user);
    return jsonNoStore({ email, profile });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await readJsonBody(request);
    const profile = await updateProfile(auth.user, body);
    return jsonNoStore({ profile });
  } catch (e) {
    return errorResponse(e);
  }
}
