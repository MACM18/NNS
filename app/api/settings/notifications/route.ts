import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  EMAIL_UPDATE_CATEGORIES,
  getEmailDeliveryPolicy,
  emailRecipientHash,
} from "@/lib/email-preferences";

const defaults: Record<string, boolean> = {
  email_notifications: true,
  app_notifications: true,
  sheet_updates: true,
  report_updates: true,
  payroll_updates: true,
  operations_digest: true,
  system_updates: false,
};

function getLegacyPreference(values: Record<string, unknown>, category: string) {
  if (values[category] === false) return false;
  if (category === "app_notifications" && values.task_reminders === false) return false;
  if (category === "report_updates" && values.invoice_alerts === false) return false;
  return true;
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const [user, policy] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, profile: { select: { preferences: true } } } }),
      getEmailDeliveryPolicy(),
    ]);
    if (!user?.email) return NextResponse.json({ error: "Account email is unavailable" }, { status: 404 });
    const notifications = (user.profile?.preferences as { notifications?: Record<string, unknown> } | null)?.notifications || {};
    const recipientHash = emailRecipientHash(user.email);
    const optOuts = await prisma.emailRecipientOptOut.findMany({ where: { recipientHash }, select: { category: true } });
    const disabledCategories = new Set(optOuts.map((entry) => entry.category));
    const result: Record<string, boolean> = {
      email_notifications: typeof notifications.email_notifications === "boolean" ? notifications.email_notifications : defaults.email_notifications,
    };
    for (const category of EMAIL_UPDATE_CATEGORIES) {
      result[category] = !disabledCategories.has(category) && getLegacyPreference(notifications, category)
        && (typeof notifications[category] === "boolean" ? notifications[category] as boolean : defaults[category]);
    }
    return NextResponse.json({
      data: result,
      adminUpdatesEnabled: policy.updatesEnabled,
      adminDisabledCategories: EMAIL_UPDATE_CATEGORIES.filter((category) => !policy.categories[category]),
    });
  } catch (error) {
    console.error("Error fetching notification preferences:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const updates: Record<string, boolean> = {};
    for (const key of ["email_notifications", ...EMAIL_UPDATE_CATEGORIES]) {
      if (key in body && typeof body[key] === "boolean") updates[key] = body[key];
    }
    if (!Object.keys(updates).length) return NextResponse.json({ error: "No valid email preferences were provided." }, { status: 400 });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, profile: { select: { id: true, preferences: true } } },
    });
    if (!user?.email || !user.profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

    const oldPreferences = user.profile.preferences && typeof user.profile.preferences === "object" && !Array.isArray(user.profile.preferences)
      ? user.profile.preferences as Record<string, unknown>
      : {};
    const oldNotifications = oldPreferences.notifications && typeof oldPreferences.notifications === "object" && !Array.isArray(oldPreferences.notifications)
      ? oldPreferences.notifications as Record<string, unknown>
      : {};
    const merged = { ...oldNotifications, ...updates };
    if (typeof updates.app_notifications === "boolean") merged.task_reminders = updates.app_notifications;
    if (typeof updates.report_updates === "boolean") merged.invoice_alerts = updates.report_updates;
    const recipientHash = emailRecipientHash(user.email);

    await prisma.$transaction(async (tx) => {
      await tx.profile.update({
        where: { id: user.profile!.id },
        data: { preferences: { ...oldPreferences, notifications: merged } as Prisma.InputJsonValue },
      });
      for (const category of EMAIL_UPDATE_CATEGORIES) {
        if (typeof updates[category] !== "boolean") continue;
        if (updates[category]) {
          await tx.emailRecipientOptOut.deleteMany({ where: { recipientHash, category } });
        } else {
          await tx.emailRecipientOptOut.upsert({
            where: { recipientHash_category: { recipientHash, category } },
            create: { recipientHash, category },
            update: { updatedAt: new Date() },
          });
        }
      }
    });

    const policy = await getEmailDeliveryPolicy();
    return NextResponse.json({
      success: true,
      data: { ...defaults, ...merged },
      adminUpdatesEnabled: policy.updatesEnabled,
      adminDisabledCategories: EMAIL_UPDATE_CATEGORIES.filter((category) => !policy.categories[category]),
    });
  } catch (error) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
