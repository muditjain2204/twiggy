import {
  errorResponse,
  jsonNoStore,
  readJsonBody,
  requireAuth,
} from "@/lib/auth";
import { execute } from "@/lib/commerce";

export async function POST(
  request: Request,
  context: { params: Promise<{ name: string }> },
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    const { name } = await context.params;
    const body = await readJsonBody(request);
    return jsonNoStore(await execute(auth.user, name, body ?? {}));
  } catch (e) {
    return errorResponse(e);
  }
}
