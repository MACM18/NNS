import { handlers } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";

const rejectedRequestLogTimes = new Map<string, number>();
const REJECTED_REQUEST_LOG_INTERVAL_MS = 60_000;

function rejectMalformedAuthRequest(
  request: NextRequest,
  reason: string,
  status: 400 | 405,
  allow?: string
) {
  const now = Date.now();
  const lastLoggedAt = rejectedRequestLogTimes.get(reason) ?? 0;
  if (now - lastLoggedAt >= REJECTED_REQUEST_LOG_INTERVAL_MS) {
    rejectedRequestLogTimes.set(reason, now);
    // Log only route metadata and query-key names. Auth codes, state, cookies,
    // and other request values must never be written to server logs.
    console.warn(
      "[auth][rejected-request]",
      JSON.stringify({
        reason,
        method: request.method,
        path: request.nextUrl.pathname,
        queryKeys: [...new Set(request.nextUrl.searchParams.keys())].sort(),
      })
    );
  }

  return NextResponse.json(
    { error: "Unsupported authentication request" },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(allow ? { Allow: allow } : {}),
      },
    }
  );
}

export async function GET(request: NextRequest) {
  const authPath = request.nextUrl.pathname.replace(/^\/api\/auth\/?/, "");
  const segments = authPath.split("/").filter(Boolean);

  // Auth.js provider sign-in and credentials callbacks are POST operations.
  // Reject GET probes before they produce full Auth.js stack traces.
  if (segments[0] === "signin" && segments.length > 1) {
    return rejectMalformedAuthRequest(
      request,
      "provider_signin_requires_post",
      405,
      "POST"
    );
  }

  if (segments[0] === "callback" && segments[1] === "credentials") {
    return rejectMalformedAuthRequest(
      request,
      "credentials_callback_requires_post",
      405,
      "POST"
    );
  }

  // A real Google authorization response contains either a code or an error.
  // Empty callback hits (seen in production logs) are not valid OAuth responses.
  if (
    segments[0] === "callback" &&
    segments[1] === "google" &&
    !request.nextUrl.searchParams.has("code") &&
    !request.nextUrl.searchParams.has("error")
  ) {
    return rejectMalformedAuthRequest(
      request,
      "google_callback_missing_response",
      400
    );
  }

  return handlers.GET(request);
}

export const POST = handlers.POST;
