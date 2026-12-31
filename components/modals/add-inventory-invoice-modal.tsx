"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, FileText, Loader2, PackagePlus, Plus, Save, Trash2 } from "lucide-react";
import type { InventoryInvoice } from "@/app/dashboard/inventory/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNotification } from "@/contexts/notification-context";

interface InventoryItemOption { id: string; name: string; unit: string; current_stock: number; drum_size?: number | null }
interface ReceiptItem {
  id?: string;
  item_id: string;
  description: string;
  unit: string;
  quantity_requested: number | "";
  quantity_issued: number | "";
  drum_number?: string;
}
interface ReceiptDetails extends InventoryInvoice { items?: Array<ReceiptItem & { item_name?: string }> }

interface AddInventoryInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  invoice?: InventoryInvoice | null;
  canManage?: boolean;
  getStatusBadge?: (status: string) => ReactNode;
}

const today = () => new Date().toISOString().slice(0, 10);
const emptyItem = (): ReceiptItem => ({ item_id: "", description: "", unit: "", quantity_requested: "", quantity_issued: "", drum_number: "" });

export function AddInventoryInvoiceModal({ open, onOpenChange, onSuccess, invoice = null, canManage = true, getStatusBadge }: AddInventoryInvoiceModalProps) {
  const { addNotification } = useNotification();
  const [loading, setLoading] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemOption[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [form, setForm] = useState({ warehouse: "Main Warehouse", date: today(), issued_by: "", drawn_by: "", status: "completed" });
  const [items, setItems] = useState<ReceiptItem[]>([emptyItem()]);
  const locked = Boolean(invoice?.is_system_generated || invoice?.locked);
  const editable = canManage && !locked;
  const editing = Boolean(invoice);
  const validItems = useMemo(() => items.filter((item) => {
    const quantity = Number(item.quantity_issued);
    return item.item_id && Number.isFinite(quantity) && (invoice ? quantity >= 0 : quantity > 0);
  }), [items, invoice]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadError(null);
    setLoadingDetails(Boolean(invoice));
    setForm({
      warehouse: invoice?.warehouse || "Main Warehouse",
      date: (invoice?.date || today()).slice(0, 10),
      issued_by: invoice?.issued_by || "",
      drawn_by: invoice?.drawn_by || "",
      status: invoice?.status || "completed",
    });
    setInvoiceNumber(invoice?.invoice_number || "");
    setItems(invoice ? [] : [emptyItem()]);

    const load = async () => {
      try {
        const optionsRequest = fetch("/api/inventory?all=true").then(async (response) => {
          if (!response.ok) throw new Error("Could not load inventory items.");
          const result = await response.json();
          if (active) setInventoryItems((result.data || []) as InventoryItemOption[]);
        });
        const detailsRequest = invoice
          ? fetch(`/api/inventory/invoices/${invoice.id}`).then(async (response) => {
              const result = await response.json();
              if (!response.ok) throw new Error(result.error || "Could not load this receipt.");
              if (active) {
                const details = result.data as ReceiptDetails;
                setForm({ warehouse: details.warehouse || "Main Warehouse", date: (details.date || invoice.date).slice(0, 10), issued_by: details.issued_by || "", drawn_by: details.drawn_by || "", status: details.status || "completed" });
                setInvoiceNumber(details.invoice_number || invoice.invoice_number);
                setItems((details.items || []).map((item) => ({ ...item, description: item.description || item.item_name || "" })));
              }
            })
          : fetch("/api/inventory/invoices?generateNumber=true").then(async (response) => {
              const result = await response.json();
              if (!response.ok) throw new Error(result.error || "Could not prepare a receipt number.");
              if (active) setInvoiceNumber(result.data || "");
            });
        await Promise.all([optionsRequest, detailsRequest]);
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Could not load the receipt.");
      } finally {
        if (active) setLoadingDetails(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [open, invoice]);

  const setField = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const updateItem = (index: number, patch: Partial<ReceiptItem>) => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  const selectItem = (index: number, itemId: string) => {
    const selected = inventoryItems.find((item) => item.id === itemId);
    updateItem(index, { item_id: itemId, description: selected?.name || "", unit: selected?.unit || "", quantity_requested: 0, quantity_issued: 0, drum_number: "" });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editable) return;
    if (!validItems.length) {
      addNotification({ title: "Receipt needs an item", message: "Select at least one inventory item and enter a quantity issued.", type: "error", category: "system" });
      return;
    }
    setLoading(true);
    try {
      if (invoice) {
        const response = await fetch(`/api/inventory/invoices/${invoice.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ warehouse: form.warehouse, date: form.date, issuedBy: form.issued_by, drawnBy: form.drawn_by, status: form.status }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not update receipt details.");
        for (const item of validItems) {
          if (!item.id) continue;
          const itemResponse = await fetch(`/api/inventory/invoices/${invoice.id}/items/${item.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ description: item.description, unit: item.unit, quantity_requested: Number(item.quantity_requested), quantity_issued: Number(item.quantity_issued) }),
          });
          const itemResult = await itemResponse.json().catch(() => ({}));
          if (!itemResponse.ok) throw new Error(itemResult.error || `Could not save ${item.description || "a receipt item"}.`);
        }
        addNotification({ title: "Receipt updated", message: `${invoice.invoice_number} was saved.`, type: "success", category: "system" });
      } else {
        const response = await fetch("/api/inventory/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            invoice_number: invoiceNumber,
            warehouse: form.warehouse,
            date: form.date,
            issued_by: form.issued_by,
            drawn_by: form.drawn_by,
            status: "completed",
            items: validItems.map((item) => ({ item_id: item.item_id, description: item.description, unit: item.unit, quantity_requested: Number(item.quantity_requested), quantity_issued: Number(item.quantity_issued), drum_number: item.drum_number })),
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not create receipt.");
        addNotification({ title: "Receipt created", message: `${invoiceNumber} was added to inventory.`, type: "success", category: "system" });
      }
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      addNotification({ title: "Receipt could not be saved", message: error instanceof Error ? error.message : "Please try again.", type: "error", category: "system" });
    } finally {
      setLoading(false);
    }
  };

  const readOnly = !editable;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[min(94vw,880px)] max-w-none flex-col gap-0 overflow-hidden rounded-xl p-0">
        <DialogHeader className="shrink-0 border-b bg-muted/20 px-4 py-3 pr-12 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded-lg bg-primary/10 p-2 text-primary"><FileText className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1"><DialogTitle className="truncate text-base">{editing ? (editable ? "Edit receipt" : "Receipt details") : "Add inventory receipt"}</DialogTitle><DialogDescription className="truncate text-xs">{invoiceNumber || "Preparing receipt number…"} · {form.warehouse || "Main warehouse"}</DialogDescription></div>
            {invoice && getStatusBadge?.(form.status)}
            {locked && <Badge variant="outline" className="shrink-0">Sheet managed</Badge>}
          </div>
        </DialogHeader>

        {loadingDetails ? <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading receipt details…</div> : loadError ? <div role="alert" className="m-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{loadError}</div> : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              <section className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">
                <div className="col-span-2 sm:col-span-4"><p className="mb-2 flex items-center gap-1.5 text-xs font-semibold"><CalendarDays className="h-3.5 w-3.5 text-primary" />Receipt information</p></div>
                <div className="space-y-1"><Label htmlFor="receipt-warehouse">Warehouse</Label><Input id="receipt-warehouse" value={form.warehouse} onChange={(event) => setField("warehouse", event.target.value)} disabled={readOnly} required /></div>
                <div className="space-y-1"><Label htmlFor="receipt-date">Date</Label><Input id="receipt-date" type="date" value={form.date} onChange={(event) => setField("date", event.target.value)} disabled={readOnly} required /></div>
                <div className="space-y-1"><Label htmlFor="receipt-issued-by">Issued by</Label><Input id="receipt-issued-by" value={form.issued_by} onChange={(event) => setField("issued_by", event.target.value)} disabled={readOnly} required /></div>
                <div className="space-y-1"><Label htmlFor="receipt-drawn-by">Collected by</Label><Input id="receipt-drawn-by" value={form.drawn_by} onChange={(event) => setField("drawn_by", event.target.value)} disabled={readOnly} /></div>
                {invoice && editable && <div className="col-span-2 space-y-1 sm:col-span-1"><Label htmlFor="receipt-status">Status</Label><Select value={form.status} onValueChange={(value) => setField("status", value)}><SelectTrigger id="receipt-status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pending">Pending</SelectItem><SelectItem value="completed">Completed</SelectItem><SelectItem value="cancelled">Cancelled</SelectItem></SelectContent></Select></div>}
              </section>

              <section className="space-y-2 border-t pt-3">
                <div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-1.5 text-xs font-semibold"><PackagePlus className="h-3.5 w-3.5 text-primary" />Materials</h3>{!editing && <span className="text-[11px] text-muted-foreground">{validItems.length} selected</span>}</div>
                {items.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">No receipt items were found.</p> : <div className="space-y-2">
                  {items.map((item, index) => {
                    const options = inventoryItems.find((option) => option.id === item.item_id);
                    const isCable = options?.name.toLowerCase().includes("drop wire cable");
                    return <div key={item.id || `new-${index}`} className="grid grid-cols-2 items-end gap-2 rounded-lg border bg-muted/15 p-2.5 sm:grid-cols-[minmax(150px,1.3fr)_minmax(130px,1fr)_74px_92px_92px_auto]">
                      <div className="col-span-2 min-w-0 space-y-1 sm:col-span-1"><Label className="text-[11px]">Inventory item</Label><Select value={item.item_id} disabled={readOnly || editing} onValueChange={(value) => selectItem(index, value)}><SelectTrigger className="h-9"><SelectValue placeholder="Select item" /></SelectTrigger><SelectContent>{inventoryItems.map((option) => <SelectItem key={option.id} value={option.id}>{option.name} ({option.unit})</SelectItem>)}</SelectContent></Select></div>
                      <div className="col-span-2 min-w-0 space-y-1 sm:col-span-1"><Label className="text-[11px]">Description</Label><Input value={item.description} onChange={(event) => updateItem(index, { description: event.target.value })} disabled={readOnly} /></div>
                      <div className="min-w-0 space-y-1"><Label className="text-[11px]">Unit</Label><Input value={item.unit} onChange={(event) => updateItem(index, { unit: event.target.value })} disabled={readOnly || !editing} /></div>
                      <div className="min-w-0 space-y-1"><Label className="text-[11px]">Requested</Label><Input type="number" min="0" step="0.01" value={item.quantity_requested} onChange={(event) => updateItem(index, { quantity_requested: event.target.value === "" ? "" : Number(event.target.value) })} disabled={readOnly} /></div>
                      <div className="min-w-0 space-y-1"><Label className="text-[11px]">Issued</Label><Input type="number" min="0" step="0.01" value={item.quantity_issued} onChange={(event) => updateItem(index, { quantity_issued: event.target.value === "" ? "" : Number(event.target.value) })} disabled={readOnly} /></div>
                      {!editing && <Button type="button" variant="ghost" size="icon" className="col-span-2 h-9 w-9 justify-self-end text-muted-foreground hover:text-destructive sm:col-span-1" aria-label={`Remove item ${index + 1}`} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="h-4 w-4" /></Button>}
                      {isCable && <div className="col-span-2 min-w-0 space-y-1 sm:col-span-6"><Label className="text-[11px]">Drum number</Label><Input value={item.drum_number || ""} onChange={(event) => updateItem(index, { drum_number: event.target.value })} disabled={readOnly} required /></div>}
                    </div>;
                  })}
                </div>}
                {!editing && <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setItems((current) => [...current, emptyItem()])}><Plus className="mr-1.5 h-3.5 w-3.5" />Add material</Button>}
                <div className="flex justify-end gap-4 border-t pt-2 text-xs text-muted-foreground"><span>{validItems.length} item{validItems.length === 1 ? "" : "s"}</span><span>Total issued: {validItems.reduce((sum, item) => sum + Number(item.quantity_issued), 0).toLocaleString()}</span></div>
              </section>
            </div>
            <DialogFooter className="shrink-0 border-t bg-background px-4 py-3 sm:px-5">
              <Button type="button" size="sm" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Close</Button>
              {editable && <Button type="submit" size="sm" disabled={loading || loadingDetails || !invoiceNumber}>{loading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}{loading ? "Saving…" : editing ? "Save receipt" : "Create receipt"}</Button>}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
