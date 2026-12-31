/** @jest-environment node */
import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GET } from "@/app/api/search/route";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  __esModule: true,
  prisma: {
    lineDetails: { findMany: jest.fn() },
    generatedInvoice: { findMany: jest.fn() },
    inventoryItem: { findMany: jest.fn() },
  },
  default: {
    lineDetails: { findMany: jest.fn() },
    generatedInvoice: { findMany: jest.fn() },
    inventoryItem: { findMany: jest.fn() },
  },
}));

const authMock = auth as jest.Mock;
const linesMock = prisma.lineDetails.findMany as jest.Mock;
const invoicesMock = prisma.generatedInvoice.findMany as jest.Mock;
const inventoryMock = prisma.inventoryItem.findMany as jest.Mock;

const request = (query: string, extras = "") => new NextRequest(`http://localhost/api/search?q=${encodeURIComponent(query)}${extras}`);

describe("global record search", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    linesMock.mockResolvedValue([]);
    invoicesMock.mockResolvedValue([]);
    inventoryMock.mockResolvedValue([]);
  });

  it("requires a signed-in user", async () => {
    authMock.mockResolvedValue(null);
    const response = await GET(request("customer"));
    expect(response.status).toBe(401);
    expect(linesMock).not.toHaveBeenCalled();
  });

  it("rejects unsupported result types and oversized terms", async () => {
    expect((await GET(request("customer", "&type=task"))).status).toBe(400);
    expect((await GET(request("x".repeat(101)))).status).toBe(400);
    expect(linesMock).not.toHaveBeenCalled();
  });

  it("searches only supported types and returns compact matching results", async () => {
    linesMock.mockResolvedValue([{
      id: "line-1", date: new Date("2026-12-30T00:00:00Z"), updatedAt: new Date("2026-12-30T12:00:00Z"),
      telephoneNo: "0342212345", name: "Nimal Perera", address: "Kandy Road", dp: "DP-12", status: "completed",
      cableStart: 0, cableMiddle: 12, cableEnd: 30,
    }, {
      id: "false-positive", date: new Date("2026-12-30T00:00:00Z"), updatedAt: new Date("2026-12-30T12:00:00Z"),
      telephoneNo: "0000000000", name: "No match", address: "Other place", dp: "DP-99", status: "pending",
      cableStart: 0, cableMiddle: 0, cableEnd: 0,
    }]);
    invoicesMock.mockResolvedValue([{ id: "invoice-1", invoiceNumber: "NNS-2026-12-A", invoiceType: "A", totalAmount: 900, month: 12, year: 2026, createdAt: new Date("2026-12-30T12:00:00Z") }]);
    inventoryMock.mockResolvedValue([{ id: "item-1", name: "Tag Tie", unit: "pcs", currentStock: 30, reorderLevel: 5, isActive: true, updatedAt: new Date("2026-12-30T12:00:00Z") }]);

    const response = await GET(request("03422", "&type=line"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.meta.total).toBe(1);
    expect(body.data[0]).toMatchObject({ id: "line-1", type: "line", title: "0342212345" });
    expect(linesMock).toHaveBeenCalledWith(expect.objectContaining({ take: 1500, select: expect.objectContaining({ telephoneNo: true }) }));
    expect(invoicesMock).not.toHaveBeenCalled();
    expect(inventoryMock).not.toHaveBeenCalled();
  });

  it("orders results by relevance and reports the requested page", async () => {
    linesMock.mockResolvedValue([{ id: "line-1", date: new Date("2026-12-29T00:00:00Z"), updatedAt: new Date("2026-12-29T00:00:00Z"), telephoneNo: "99887766", name: "Nimal Perera", address: "Kandy", dp: "DP-2", status: "completed", cableStart: 0, cableMiddle: 0, cableEnd: 0 }]);
    invoicesMock.mockResolvedValue([{ id: "invoice-1", invoiceNumber: "Nimal-2026", invoiceType: "A", totalAmount: 1000, month: 12, year: 2026, createdAt: new Date("2026-12-30T00:00:00Z") }]);
    const response = await GET(request("Nimal", "&page=2&limit=1"));
    const body = await response.json();
    expect(body.meta).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(body.data).toHaveLength(1);
  });
});
