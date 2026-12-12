import { NextRequest, NextResponse } from "next/server";
import { EMAIL_UPDATE_CATEGORY_INFO, unsubscribeEmailToken, verifyUnsubscribeToken } from "@/lib/email-preferences";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const htmlEscape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c);
const page = (title: string, body: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>${htmlEscape(title)} · NNS Enterprise</title></head><body style="margin:0;background:#f3f6f8;color:#263746;font-family:Arial,Helvetica,sans-serif"><main style="max-width:520px;margin:10vh auto;padding:28px;background:#fff;border:1px solid #dce5eb;border-radius:12px"><div style="font-size:13px;font-weight:bold;color:#135c83;letter-spacing:.08em">NNS ENTERPRISE</div>${body}</main></body></html>`;

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  try {
    const payload = verifyUnsubscribeToken(token);
    if (!payload) return new NextResponse(page("Invalid link", "<h1 style=\"font-size:22px\">This unsubscribe link is invalid or expired.</h1><p>Manage email preferences from your signed-in profile.</p>"), { status: 400, headers });
    const label = htmlEscape(EMAIL_UPDATE_CATEGORY_INFO[payload.category].label.toLowerCase());
    return new NextResponse(page("Confirm unsubscribe", `<h1 style="font-size:22px">Unsubscribe from ${label}?</h1><p>New ${label} emails will stop for this recipient. You can re-enable them from your NNS profile later.</p><form method="post" action="/email/unsubscribe"><input type="hidden" name="token" value="${htmlEscape(token)}"><button style="border:0;border-radius:7px;padding:12px 18px;background:#134160;color:white;font-size:15px;font-weight:bold;cursor:pointer">Unsubscribe</button></form>`), { status: 200, headers });
  } catch {
    return new NextResponse(page("Unavailable", "<h1 style=\"font-size:22px\">Email preferences are unavailable.</h1><p>Please use the notification settings in your NNS profile.</p>"), { status: 503, headers });
  }
}

export async function POST(request: NextRequest) {
  try {
    let token = request.nextUrl.searchParams.get("token") || "";
    const contentType = request.headers.get("content-type") || "";
    if (!token && contentType.includes("application/x-www-form-urlencoded")) {
      token = new URLSearchParams(await request.text()).get("token") || "";
    } else if (!token && contentType.includes("application/json")) {
      const body = await request.json().catch(() => ({}));
      token = typeof body.token === "string" ? body.token : "";
    }
    if (!token || !await unsubscribeEmailToken(token)) {
      return new NextResponse(page("Invalid link", "<h1 style=\"font-size:22px\">This unsubscribe link is invalid or expired.</h1><p>Manage email preferences from your signed-in profile.</p>"), { status: 400, headers });
    }
    return new NextResponse(page("Unsubscribed", "<h1 style=\"font-size:22px\">You are unsubscribed.</h1><p>This category of email updates will no longer be sent to this address. You can re-enable it from your NNS profile.</p>"), { status: 200, headers });
  } catch {
    return new NextResponse(page("Unable to unsubscribe", "<h1 style=\"font-size:22px\">We could not update email preferences.</h1><p>Please try again or change the setting from your NNS profile.</p>"), { status: 503, headers });
  }
}
