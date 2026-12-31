import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type SearchType = "line" | "invoice" | "inventory";
type SearchRecord = {
  id: string;
  type: SearchType;
  title: string;
  subtitle: string;
  description: string;
  relevance: number;
  updatedAt: string;
};

const CANDIDATE_LIMIT = 1500;
const ALLOWED_TYPES = new Set(["all", "line", "invoice", "inventory"]);

function normalized(value: unknown) {
  return String(value ?? "").normalize("NFKC").trim().toLocaleLowerCase("en-US");
}

function matches(query: string, values: unknown[]) {
  const q = normalized(query);
  if (!q) return false;
  return values.some((value) => {
    const text = normalized(value);
    if (text.includes(q)) return true;
    const digits = q.replace(/\D/g, "");
    return digits.length >= 3 && text.replace(/\D/g, "").includes(digits);
  });
}

function score(query: string, values: unknown[]) {
  const q = normalized(query);
  let best = 0;
  for (const value of values) {
    const text = normalized(value);
    if (!text) continue;
    if (text === q) best = Math.max(best, 100);
    else if (text.startsWith(q)) best = Math.max(best, 80);
    else if (text.includes(q)) best = Math.max(best, 60);
    else if (q.replace(/\D/g, "").length >= 3 && text.replace(/\D/g, "").includes(q.replace(/\D/g, ""))) best = Math.max(best, 50);
  }
  return best;
}

function typeParam(value: string | null) {
  const type = (value || "all").toLowerCase();
  return ALLOWED_TYPES.has(type) ? type : null;
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const rawQuery = (params.get("q") || "").normalize("NFKC").trim();
  if (rawQuery.length > 100) return NextResponse.json({ error: "Search query is too long" }, { status: 400 });
  const query = rawQuery;
  const type = typeParam(params.get("type"));
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.get("page") || "1", 10) || 1));
  const limit = Math.max(1, Math.min(50, Number.parseInt(params.get("limit") || "25", 10) || 25));

  if (!type) return NextResponse.json({ error: "Unsupported record type" }, { status: 400 });
  if (query.length < 2) return NextResponse.json({ data: [], meta: { total: 0, page, limit, truncated: false } });

  const results: SearchRecord[] = [];
  let truncated = false;

  if (type === "all" || type === "line") {
    const rows = await prisma.lineDetails.findMany({
      where: { OR: [
        { telephoneNo: { contains: query, mode: "insensitive" } },
        { name: { contains: query, mode: "insensitive" } },
        { address: { contains: query, mode: "insensitive" } },
        { dp: { contains: query, mode: "insensitive" } },
      ] },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take: CANDIDATE_LIMIT,
      select: { id: true, date: true, updatedAt: true, telephoneNo: true, name: true, address: true, dp: true, status: true, cableStart: true, cableMiddle: true, cableEnd: true },
    });
    truncated ||= rows.length === CANDIDATE_LIMIT;
    for (const row of rows) {
      const searchable = [row.telephoneNo, row.name, row.address, row.dp];
      if (!matches(query, searchable)) continue;
      const customer = row.name || "Customer not set";
      const dp = row.dp ? `DP ${row.dp}` : "DP not set";
      results.push({
        id: row.id,
        type: "line",
        title: row.telephoneNo || customer,
        subtitle: [customer, dp].filter(Boolean).join(" · "),
        description: [row.address, row.status || "In progress"].filter(Boolean).join(" · "),
        relevance: score(query, searchable),
        updatedAt: row.updatedAt.toISOString(),
      });
    }
  }

  if (type === "all" || type === "invoice") {
    const rows = await prisma.generatedInvoice.findMany({
      where: { invoiceType: { in: ["A", "B"] }, invoiceNumber: { contains: query, mode: "insensitive" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: CANDIDATE_LIMIT,
      select: { id: true, invoiceNumber: true, invoiceType: true, totalAmount: true, month: true, year: true, createdAt: true },
    });
    truncated ||= rows.length === CANDIDATE_LIMIT;
    for (const row of rows) {
      if (!matches(query, [row.invoiceNumber])) continue;
      const period = row.month && row.year ? `${String(row.month).padStart(2, "0")}/${row.year}` : "";
      results.push({
        id: row.id,
        type: "invoice",
        title: row.invoiceNumber,
        subtitle: [`Invoice ${row.invoiceType || ""}`.trim(), period].filter(Boolean).join(" · "),
        description: row.totalAmount == null ? "Amount not set" : `LKR ${Number(row.totalAmount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        relevance: score(query, [row.invoiceNumber]),
        updatedAt: row.createdAt.toISOString(),
      });
    }
  }

  if (type === "all" || type === "inventory") {
    const rows = await prisma.inventoryItem.findMany({
      where: { name: { contains: query, mode: "insensitive" } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: CANDIDATE_LIMIT,
      select: { id: true, name: true, currentStock: true, reorderLevel: true, unit: true, isActive: true, updatedAt: true },
    });
    truncated ||= rows.length === CANDIDATE_LIMIT;
    for (const row of rows) {
      if (!matches(query, [row.name])) continue;
      results.push({
        id: row.id,
        type: "inventory",
        title: row.name,
        subtitle: row.isActive ? "Inventory item" : "Inactive inventory item",
        description: `Stock ${Number(row.currentStock)} ${row.unit} · Reorder at ${Number(row.reorderLevel)} ${row.unit}`,
        relevance: score(query, [row.name]),
        updatedAt: row.updatedAt.toISOString(),
      });
    }
  }

  results.sort((a, b) => b.relevance - a.relevance || b.updatedAt.localeCompare(a.updatedAt) || a.type.localeCompare(b.type) || a.id.localeCompare(b.id));
  const total = results.length;
  const start = (page - 1) * limit;
  return NextResponse.json({ data: results.slice(start, start + limit), meta: { total, page, limit, truncated } }, { headers: { "Cache-Control": "private, no-store" } });
}
