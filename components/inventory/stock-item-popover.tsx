"use client";

import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, Package, Pencil, Trash2, X } from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import type { InventoryItem } from "@/app/dashboard/inventory/page";
import { AnchoredRecordPopover } from "@/components/ui/anchored-record-popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useNotification } from "@/contexts/notification-context";

const itemSchema = z.object({
  name: z.string().min(2, "Item name must be at least 2 characters."),
  reorder_level: z.coerce.number({ error: "Reorder level must be a number." }).min(0, "Reorder level cannot be negative."),
  current_stock: z.coerce.number({ error: "Current stock must be a number." }).finite("Current stock must be a finite number."),
});

interface StockItemPopoverProps {
  item: InventoryItem;
  canManage: boolean;
  onSaved: () => void;
  onDelete?: (item: InventoryItem) => void;
  renderAnchor: (open: () => void, isOpen: boolean) => React.ReactElement;
  status: React.ReactNode;
}

function StockItemEditor({ item, onSaved, onCancel }: { item: InventoryItem; onSaved: () => void; onCancel: () => void }) {
  const { addNotification } = useNotification();
  const [stockEditable, setStockEditable] = useState(false);
  const form = useForm<z.input<typeof itemSchema>, unknown, z.output<typeof itemSchema>>({
    resolver: zodResolver(itemSchema),
    defaultValues: { name: item.name, reorder_level: item.reorder_level || 0, current_stock: item.current_stock || 0 },
  });

  const save = async (values: z.output<typeof itemSchema>) => {
    try {
      const response = await fetch(`/api/inventory/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          reorder_level: values.reorder_level,
          ...(stockEditable ? { current_stock: values.current_stock } : {}),
        }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Failed to update item");
      }
      addNotification({ title: "Success", message: "Inventory item updated successfully.", type: "success", category: "system" });
      onSaved();
    } catch (error) {
      addNotification({ title: "Error", message: error instanceof Error ? error.message : "Failed to update item", type: "error", category: "system" });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)} className="space-y-3 p-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>Item name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-3">
          <FormField control={form.control} name="reorder_level" render={({ field }) => (
            <FormItem><FormLabel>Reorder level</FormLabel><FormControl><Input type="number" step="any" {...field} value={field.value as number | string} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="current_stock" render={({ field }) => (
            <FormItem><FormLabel>On hand</FormLabel><FormControl><Input type="number" step="any" {...field} value={field.value as number | string} disabled={!stockEditable} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <button type="button" className="text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => setStockEditable((value) => !value)}>
          {stockEditable ? "Lock on-hand quantity" : "Unlock on-hand quantity"}
        </button>
        {stockEditable && <p className="text-xs text-muted-foreground">Negative values are allowed for opening balances and corrected source records.</p>}
        <div className="flex justify-end gap-2 border-t pt-3">
          <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={form.formState.isSubmitting}>Cancel</Button>
          <Button type="submit" size="sm" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Save changes"}</Button>
        </div>
      </form>
    </Form>
  );
}

export function StockItemPopover({ item, canManage, onSaved, onDelete, renderAnchor, status }: StockItemPopoverProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const close = () => { setOpen(false); setEditing(false); };

  return (
    <AnchoredRecordPopover anchor={renderAnchor(() => setOpen(true), open)} open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(false); }}>
      <div className="flex items-start gap-3 border-b bg-muted/30 px-4 py-3">
        <span className="rounded-lg bg-primary/10 p-2 text-primary"><Package className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold">{item.name}</h3><p className="text-xs text-muted-foreground">Stock item · {item.unit}</p></div>
        <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={close} aria-label="Close item details"><X className="h-4 w-4" /></Button>
      </div>
      {editing ? (
        <StockItemEditor item={item} onCancel={() => setEditing(false)} onSaved={() => { close(); onSaved(); }} />
      ) : (
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-background p-3"><div><p className="text-xs text-muted-foreground">On hand</p><p className="text-xl font-bold tabular-nums">{item.current_stock} <span className="text-sm font-normal text-muted-foreground">{item.unit}</span></p></div>{status}</div>
          <div className="grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-muted/40 p-2.5"><p className="text-muted-foreground">Reorder level</p><p className="mt-1 font-semibold tabular-nums">{item.reorder_level || 0} {item.unit}</p></div><div className="rounded-lg bg-muted/40 p-2.5"><p className="text-muted-foreground">Last updated</p><p className="mt-1 flex items-center gap-1 font-semibold"><CalendarDays className="h-3 w-3" aria-hidden="true" />{item.last_updated ? new Date(item.last_updated).toLocaleDateString() : "Not recorded"}</p></div></div>
          {canManage && <div className="flex justify-between gap-2 border-t pt-3"><Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit item</Button>{onDelete && <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { close(); onDelete(item); }}><Trash2 className="mr-1.5 h-3.5 w-3.5" />Remove</Button>}</div>}
        </div>
      )}
    </AnchoredRecordPopover>
  );
}
