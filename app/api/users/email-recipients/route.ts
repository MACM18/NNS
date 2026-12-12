import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EMAIL_UPDATE_CATEGORIES, EMAIL_UPDATE_CATEGORY_INFO } from "@/lib/email-preferences";

const categoryDefaults: Record<string, boolean> = {
  app_notifications: true,
  sheet_updates: true,
  report_updates: true,
  payroll_updates: true,
  operations_digest: true,
  system_updates: false,
};

async function requireEmailAdmin() {
  const session = await auth();
  if (!session?.user?.id) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const profile = await prisma.profile.findUnique({ where: { userId: session.user.id }, select: { role: true } });
  if (!["admin", "superadmin"].includes((profile?.role || "").toLowerCase())) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { session };
}

function notificationPreferences(value: Prisma.JsonValue | null) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {} as Record<string, unknown>;
  const notifications = (value as Record<string, unknown>).notifications;
  return notifications && typeof notifications === "object" && !Array.isArray(notifications)
    ? notifications as Record<string, unknown>
    : {};
}

export async function GET() {
  try {
    const access = await requireEmailAdmin();
    if ("error" in access) return access.error;
    const profiles = await prisma.profile.findMany({
      orderBy: [{ fullName: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        userId: true,
        email: true,
        fullName: true,
        role: true,
        preferences: true,
        user: { select: { email: true } },
      },
    });
    const recipients = profiles.map((profile) => {
      const notifications = notificationPreferences(profile.preferences);
      return {
        userId: profile.userId,
        fullName: profile.fullName || profile.user.email,
        role: profile.role,
        loginEmail: profile.user.email,
        profileEmail: profile.email,
        notificationEmail: profile.email || profile.user.email,
        usesLoginEmail: !profile.email || profile.email.toLowerCase() === profile.user.email.toLowerCase(),
        emailNotifications: typeof notifications.email_notifications === "boolean" ? notifications.email_notifications : true,
        categories: Object.fromEntries(EMAIL_UPDATE_CATEGORIES.map((category) => [
          category,
          typeof notifications[category] === "boolean" ? notifications[category] : categoryDefaults[category],
        ])),
      };
    });
    return NextResponse.json({ recipients, categories: EMAIL_UPDATE_CATEGORY_INFO });
  } catch (error) {
    console.error("Could not load email recipients:", error);
    return NextResponse.json({ error: "Could not load email recipients" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await requireEmailAdmin();
    if ("error" in access) return access.error;
    const body = await request.json();
    if (typeof body.userId !== "string" || body.userId.length > 64) {
      return NextResponse.json({ error: "A valid user is required." }, { status: 400 });
    }
    const profile = await prisma.profile.findUnique({
      where: { userId: body.userId },
      select: { id: true, email: true, preferences: true },
    });
    if (!profile) return NextResponse.json({ error: "User profile not found." }, { status: 404 });

    const updates: Record<string, unknown> = {};
    let profileEmail: string | null | undefined;
    if (Object.prototype.hasOwnProperty.call(body, "notificationEmail")) {
      if (body.notificationEmail !== null && typeof body.notificationEmail !== "string") {
        return NextResponse.json({ error: "Notification email must be an email address or blank." }, { status: 400 });
      }
      const candidate = typeof body.notificationEmail === "string" ? body.notificationEmail.trim() : "";
      if (candidate && (candidate.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate))) {
        return NextResponse.json({ error: "Enter a valid notification email address." }, { status: 400 });
      }
      profileEmail = candidate ? candidate.toLowerCase() : null;
    }
    if (typeof body.emailNotifications === "boolean") updates.email_notifications = body.emailNotifications;
    if (body.category !== undefined || body.enabled !== undefined) {
      if (typeof body.category !== "string" || !(EMAIL_UPDATE_CATEGORIES as readonly string[]).includes(body.category) || typeof body.enabled !== "boolean") {
        return NextResponse.json({ error: "Choose a valid email category and enabled state." }, { status: 400 });
      }
      updates[body.category] = body.enabled;
    }
    if (profileEmail === undefined && !Object.keys(updates).length) {
      return NextResponse.json({ error: "No email recipient changes were provided." }, { status: 400 });
    }

    const root = profile.preferences && typeof profile.preferences === "object" && !Array.isArray(profile.preferences)
      ? profile.preferences as Record<string, unknown>
      : {};
    const notifications = notificationPreferences(profile.preferences);
    await prisma.profile.update({
      where: { id: profile.id },
      data: {
        ...(profileEmail !== undefined ? { email: profileEmail } : {}),
        ...(Object.keys(updates).length ? {
          preferences: { ...root, notifications: { ...notifications, ...updates } } as Prisma.InputJsonValue,
        } : {}),
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Could not update email recipient:", error);
    return NextResponse.json({ error: "Could not update email recipient" }, { status: 500 });
  }
}
