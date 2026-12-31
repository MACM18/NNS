import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordInventoryStockEvent } from "@/lib/inventory-stock-event-service";
import { processPendingIssuedWrites, queueInventoryInvoice, removeInventoryInvoiceContributions } from "@/lib/google-sheet-issued-sync";

// GET /api/inventory/invoices/[id] - Get single invoice with items
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const invoice = await prisma.inventoryInvoice.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            item: true,
          },
        },
        materialBalanceImport: { select: { id: true, connectionId: true, importedAt: true } },
        corrections: { select: { id: true } },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const formattedItems = (invoice.items || []).map((it) => ({
      id: it.id,
      invoice_id: it.invoiceId,
      item_id: it.itemId,
      description: it.description,
      unit: it.unit,
      quantity_requested: Number(it.quantityRequested ?? 0),
      quantity_issued: Number(it.quantityIssued ?? 0),
      created_at: it.createdAt?.toISOString(),
      item_name: it.item?.name || "",
    }));

    const formatted = {
      id: invoice.id,
      invoice_number: invoice.invoiceNumber,
      warehouse: invoice.warehouse,
      date: invoice.date ? invoice.date.toISOString().slice(0, 10) : null,
      issued_by: invoice.issuedBy || "",
      drawn_by: invoice.drawnBy || "",
      total_items: Number(invoice.totalItems || 0),
      status: invoice.status,
      source_type: invoice.sourceType || null,
      source_key: invoice.sourceKey || null,
      material_balance_import_id: invoice.materialBalanceImportId || null,
      source_date: invoice.sourceDate?.toISOString().slice(0, 10) || null,
      is_system_generated: invoice.isSystemGenerated,
      canonical_day_status: invoice.isSystemGenerated && invoice.sourceType === "google_material_balance_issue"
        ? invoice.status
        : null,
      latest_import_reference: invoice.materialBalanceImport?.id || null,
      source_connection_id: invoice.materialBalanceImport?.connectionId || null,
      last_synced_at: invoice.materialBalanceImport?.importedAt?.toISOString() || null,
      revision_count: invoice.corrections?.length || 0,
      locked: invoice.isSystemGenerated,
      created_at: invoice.createdAt?.toISOString(),
      updated_at: invoice.updatedAt?.toISOString(),
      items: formattedItems,
    };

    return NextResponse.json({ data: formatted });
  } catch (error) {
    console.error("Error fetching invoice:", error);
    return NextResponse.json(
      { error: "Failed to fetch invoice" },
      { status: 500 }
    );
  }
}

// DELETE /api/inventory/invoices/[id] - Delete invoice and its items
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const profile = await prisma.profile.findUnique({
      where: { userId: session.user.id },
      select: { id: true, role: true },
    });
    if (!["admin", "moderator", "superadmin"].includes((profile?.role || "").toLowerCase())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;

    const targetInvoice = await prisma.inventoryInvoice.findUnique({
      where: { id },
      select: { isSystemGenerated: true },
    });
    if (!targetInvoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (targetInvoice.isSystemGenerated) {
      return NextResponse.json(
        { error: "System-generated Material Balance invoices cannot be deleted; create a correction through the next sync" },
        { status: 409 },
      );
    }

    // Delete in transaction to ensure consistency
    await prisma.$transaction(async (tx: any) => {
      await removeInventoryInvoiceContributions(id, tx);
      const items = await tx.inventoryInvoiceItem.findMany({
        where: { invoiceId: id },
        select: { itemId: true, quantityIssued: true },
      });
      for (const item of items) {
        if (item.itemId) {
          const inventoryItem = await tx.inventoryItem.findUnique({ where: { id: item.itemId } });
          const previousStock = Number(inventoryItem?.currentStock || 0);
          const newStock = previousStock - Number(item.quantityIssued || 0);
          await tx.inventoryItem.update({
            where: { id: item.itemId },
            data: { currentStock: newStock },
          });
          await recordInventoryStockEvent(tx, {
            inventoryItemId: item.itemId,
            previousStock,
            newStock,
            sourceType: "inventory_receipt",
            sourceReferenceId: id,
            createdById: profile?.id || null,
            reason: "Inventory receipt deleted",
          });
        }
      }
      // First delete related invoice items
      await tx.inventoryInvoiceItem.deleteMany({
        where: { invoiceId: id },
      });

      // Then delete the invoice
      await tx.inventoryInvoice.delete({
        where: { id },
      });
    });
    await processPendingIssuedWrites();

    return NextResponse.json({
      success: true,
      message: "Invoice deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting invoice:", error);
    return NextResponse.json(
      { error: "Failed to delete invoice" },
      { status: 500 }
    );
  }
}

// PATCH /api/inventory/invoices/[id] - Update invoice
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const profile = await prisma.profile.findUnique({
      where: { userId: session.user.id },
      select: { role: true },
    });
    if (!["admin", "moderator", "superadmin"].includes((profile?.role || "").toLowerCase())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();

    const targetInvoice = await prisma.inventoryInvoice.findUnique({
      where: { id },
      select: { isSystemGenerated: true },
    });
    if (!targetInvoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (targetInvoice.isSystemGenerated) {
      return NextResponse.json(
        { error: "System-generated Material Balance invoices cannot be edited; create a correction through the next sync" },
        { status: 409 },
      );
    }

    const allowedFields = [
      "invoiceNumber",
      "warehouse",
      "date",
      "issuedBy",
      "drawnBy",
      "invoiceImageUrl",
      "status",
      "paymentStatus",
      "totalCost",
      "currencyCode",
      "dueDate",
    ];
    const data = Object.fromEntries(
      Object.entries(body).filter(([key]) => allowedFields.includes(key)),
    );
    if (typeof data.date === "string") {
      const parsedDate = new Date(`${data.date.slice(0, 10)}T00:00:00.000Z`);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json({ error: "Receipt date is invalid" }, { status: 400 });
      }
      data.date = parsedDate;
    }
    const invoice = await prisma.$transaction(async (tx) => {
      const saved = await tx.inventoryInvoice.update({ where: { id }, data });
      await queueInventoryInvoice(id, tx);
      return saved;
    });
    await processPendingIssuedWrites();

    return NextResponse.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    console.error("Error updating invoice:", error);
    return NextResponse.json(
      { error: "Failed to update invoice" },
      { status: 500 }
    );
  }
}
