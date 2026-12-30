"use client";

import { AlertTriangle } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InventoryItem } from "@/app/dashboard/inventory/page";

interface CriticalAlertsProps {
  items: InventoryItem[];
  onFilterLowStock: () => void;
  isLoading?: boolean;
}

type StockAlert = "out" | "critical" | "low";

function getAlertType(item: InventoryItem): StockAlert | null {
  if (item.current_stock <= 0) return "out";
  if (item.reorder_level > 0 && item.current_stock / item.reorder_level <= 1) return "critical";
  if (item.reorder_level > 0 && item.current_stock / item.reorder_level < 1.5) return "low";
  return null;
}

export function CriticalAlerts({ items, onFilterLowStock, isLoading = false }: CriticalAlertsProps) {
  const attentionItems = items
    .map((item) => ({ item, type: getAlertType(item) }))
    .filter((entry): entry is { item: InventoryItem; type: StockAlert } => entry.type !== null)
    .sort((a, b) => a.item.current_stock - b.item.current_stock);

  if (!isLoading && attentionItems.length === 0) return null;

  const outCount = attentionItems.filter(({ type }) => type === "out").length;
  const criticalCount = attentionItems.filter(({ type }) => type === "critical").length;
  const lowCount = attentionItems.filter(({ type }) => type === "low").length;

  return (
    <Card className="overflow-hidden rounded-xl border border-red-500/20 bg-red-500/[0.035] shadow-xs">
      <CardHeader className="flex flex-row items-center justify-between gap-3 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-500/10 text-red-500" aria-hidden="true">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <CardTitle className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
              Needs attention
              <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">{isLoading ? "…" : attentionItems.length}</Badge>
            </CardTitle>
            <CardDescription className="mt-0.5 flex flex-wrap gap-x-2 text-[11px]" aria-live="polite">
              {isLoading ? "Checking current stock levels" : <>
                {outCount > 0 && <span>{outCount} out of stock</span>}
                {criticalCount > 0 && <span>{criticalCount} critical</span>}
                {lowCount > 0 && <span>{lowCount} low stock</span>}
              </>}
            </CardDescription>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onFilterLowStock}
          disabled={isLoading}
          className="h-8 shrink-0 border-red-500/20 px-2.5 text-[11px] text-red-500 hover:border-red-500/30 hover:bg-red-500/5"
        >
          View stock list
        </Button>
      </CardHeader>
    </Card>
  );
}
