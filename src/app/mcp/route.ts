import { errorResponse, requireAuth } from "@/lib/auth";
import { handleMcpRequest } from "@/lib/mcp";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;
  try {
    return await handleMcpRequest(auth.user, request);
  } catch (e) {
    return errorResponse(e);
  }
}

function methodNotAllowed() {
  return new Response(null, {
    status: 405,
    headers: { Allow: "POST" },
  });
}

export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const PATCH = methodNotAllowed;
