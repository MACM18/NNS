import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const EMAIL_UPDATE_CATEGORIES = [
  "app_notifications",
  "sheet_updates",
  "report_updates",
  "payroll_updates",
  "operations_digest",
  "system_updates",
] as const;

export type EmailUpdateCategory = (typeof EMAIL_UPDATE_CATEGORIES)[number];

export const EMAIL_UPDATE_CATEGORY_INFO: Record<EmailUpdateCategory, { label: string; description: string }> = {
  app_notifications: { label: "App alerts", description: "Operational alerts sent to your account email." },
  sheet_updates: { label: "Google Sheets updates", description: "Monthly sheet links, sharing reports, and import summaries." },
  report_updates: { label: "Report links", description: "Monthly report links you or a manager requests by email." },
  payroll_updates: { label: "Payroll updates", description: "Payslips and payroll period notifications." },
  operations_digest: { label: "Operations digest", description: "Periodic summaries of operations activity." },
  system_updates: { label: "System updates", description: "Important service and maintenance announcements." },
};

export type EmailDeliveryPolicy = {
  updatesEnabled: boolean;
  categories: Record<EmailUpdateCategory, boolean>;
};

export const DEFAULT_EMAIL_DELIVERY_POLICY: EmailDeliveryPolicy = {
  updatesEnabled: true,
  categories: Object.fromEntries(EMAIL_UPDATE_CATEGORIES.map((category) => [category, true])) as Record<EmailUpdateCategory, boolean>,
};

function secret() {
  const value = process.env.EMAIL_PREFERENCE_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!value || value.length < 32) throw new Error("A 32-character AUTH_SECRET or EMAIL_PREFERENCE_SECRET is required for email preferences.");
  return value;
}

export function normalizeEmailRecipient(email: string) {
  return email.trim().toLowerCase();
}

export function emailRecipientHash(email: string) {
  return createHmac("sha256", secret()).update(normalizeEmailRecipient(email)).digest("hex");
}

export function isEmailUpdateCategory(value: string): value is EmailUpdateCategory {
  return (EMAIL_UPDATE_CATEGORIES as readonly string[]).includes(value);
}

export async function getEmailDeliveryPolicy(): Promise<EmailDeliveryPolicy> {
  const saved = await prisma.emailDeliveryPolicy.findUnique({ where: { id: "global" } });
  const categories = saved?.categories && typeof saved.categories === "object" && !Array.isArray(saved.categories)
    ? saved.categories as Record<string, unknown>
    : {};
  return {
    updatesEnabled: saved?.updatesEnabled ?? true,
    categories: Object.fromEntries(EMAIL_UPDATE_CATEGORIES.map((category) => [
      category,
      typeof categories[category] === "boolean" ? categories[category] as boolean : true,
    ])) as Record<EmailUpdateCategory, boolean>,
  };
}

export async function isRecipientEmailEnabled(email: string, category: EmailUpdateCategory) {
  const normalizedEmail = normalizeEmailRecipient(email);
  const recipientHash = emailRecipientHash(normalizedEmail);
  const [optOut, profile] = await Promise.all([
    prisma.emailRecipientOptOut.findUnique({
      where: { recipientHash_category: { recipientHash, category } },
      select: { id: true },
    }),
    prisma.profile.findFirst({
      where: { email: { equals: normalizedEmail, mode: "insensitive" } },
      select: { preferences: true },
    }),
  ]);
  if (optOut) return false;

  // Profile.email can be a separate notification address from the login email.
  // Check it directly so profile-level preferences also apply to that address.
  const user = profile ? null : await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
    select: { profile: { select: { preferences: true } } },
  });
  const preferences = profile?.preferences ?? user?.profile?.preferences;
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) return true;
  const notifications = (preferences as { notifications?: unknown }).notifications;
  if (!notifications || typeof notifications !== "object" || Array.isArray(notifications)) return true;
  const values = notifications as Record<string, unknown>;
  if (values.email_notifications === false) return false;
  if (values[category] === false) return false;
  // Respect settings saved by older versions of the profile screen.
  if (category === "app_notifications" && values.task_reminders === false) return false;
  if (category === "report_updates" && values.invoice_alerts === false) return false;
  return true;
}

export async function setRecipientEmailEnabled(email: string, category: EmailUpdateCategory, enabled: boolean) {
  const recipientHash = emailRecipientHash(email);
  if (enabled) {
    await prisma.emailRecipientOptOut.deleteMany({ where: { recipientHash, category } });
    return;
  }
  await prisma.emailRecipientOptOut.upsert({
    where: { recipientHash_category: { recipientHash, category } },
    create: { recipientHash, category },
    update: { updatedAt: new Date() },
  });
}

type UnsubscribePayload = { v: 1; recipientHash: string; category: EmailUpdateCategory; exp: number };

export function createUnsubscribeToken(email: string, category: EmailUpdateCategory) {
  const payload: UnsubscribePayload = {
    v: 1,
    recipientHash: emailRecipientHash(email),
    category,
    exp: Date.now() + 5 * 365 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyUnsubscribeToken(token: string): UnsubscribePayload | null {
  if (token.length > 512) return null;
  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra) return null;
  const expected = createHmac("sha256", secret()).update(encoded).digest();
  let provided: Buffer;
  try { provided = Buffer.from(signature, "base64url"); } catch { return null; }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<UnsubscribePayload>;
    if (payload.v !== 1 || typeof payload.recipientHash !== "string" || !/^[a-f0-9]{64}$/.test(payload.recipientHash)) return null;
    if (typeof payload.category !== "string" || !isEmailUpdateCategory(payload.category)) return null;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return payload as UnsubscribePayload;
  } catch { return null; }
}

export async function unsubscribeEmailToken(token: string) {
  const payload = verifyUnsubscribeToken(token);
  if (!payload) return false;
  await prisma.emailRecipientOptOut.upsert({
    where: { recipientHash_category: { recipientHash: payload.recipientHash, category: payload.category } },
    create: { recipientHash: payload.recipientHash, category: payload.category },
    update: { updatedAt: new Date() },
  });
  return true;
}

export function getPublicAppUrl() {
  const raw = process.env.APP_URL || process.env.NEXTAUTH_URL || "https://nns.lk";
  const url = new URL(raw);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("APP_URL or NEXTAUTH_URL must use HTTPS for email preference links.");
  }
  return url.origin.replace(/\/+$/, "");
}
