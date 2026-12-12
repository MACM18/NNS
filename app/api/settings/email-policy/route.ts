import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_EMAIL_DELIVERY_POLICY,
  EMAIL_UPDATE_CATEGORIES,
  EMAIL_UPDATE_CATEGORY_INFO,
  getEmailDeliveryPolicy,
} from "@/lib/email-preferences";

async function isEmailAdmin() {
  const session = await auth();
  if (!session?.user?.id) return false;
  const profile = await prisma.profile.findUnique({ where: { userId: session.user.id }, select: { role: true } });
  return ["admin", "superadmin"].includes((profile?.role || "").toLowerCase());
}

export async function GET() {
  try {
    if (!await isEmailAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ data: await getEmailDeliveryPolicy(), categories: EMAIL_UPDATE_CATEGORY_INFO });
  } catch (error) {
    console.error("Could not load email delivery policy:", error);
    return NextResponse.json({ error: "Could not load email delivery policy" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    if (!await isEmailAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const body = await request.json();
    if (typeof body.updatesEnabled !== "boolean" || !body.categories || typeof body.categories !== "object" || Array.isArray(body.categories)) {
      return NextResponse.json({ error: "Provide an overall email-update switch and category switches." }, { status: 400 });
    }
    for (const category of EMAIL_UPDATE_CATEGORIES) {
      if (typeof body.categories[category] !== "boolean") {
        return NextResponse.json({ error: `Choose whether ${EMAIL_UPDATE_CATEGORY_INFO[category].label} emails are enabled.` }, { status: 400 });
      }
    }
    const categories = Object.fromEntries(EMAIL_UPDATE_CATEGORIES.map((category) => [category, body.categories[category]]));
    const data = await prisma.emailDeliveryPolicy.upsert({
      where: { id: "global" },
      create: { id: "global", updatesEnabled: body.updatesEnabled, categories },
      update: { updatesEnabled: body.updatesEnabled, categories },
    });
    const policy = {
      updatesEnabled: data.updatesEnabled,
      categories: { ...DEFAULT_EMAIL_DELIVERY_POLICY.categories, ...(data.categories as Record<string, boolean>) },
    };
    return NextResponse.json({ success: true, data: policy });
  } catch (error) {
    console.error("Could not update email delivery policy:", error);
    return NextResponse.json({ error: "Could not update email delivery policy" }, { status: 500 });
  }
}
