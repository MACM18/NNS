"use client";

import { Plus, RefreshCw, SlidersHorizontal, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DashboardPageMetrics } from "@/contexts/dashboard-header-context";

interface InventoryWorkspaceHeaderProps {
  lastRefreshedAt: Date | null;
  loading: boolean;
  errorCount: number;
  canManageItems: boolean;
  onRefresh: () => void;
  onAddReceipt: () => void;
  onRecordWaste: () => void;
  onManageItems: () => void;
}

export function InventoryWorkspaceHeader({
  lastRefreshedAt,
  loading,
  errorCount,
  canManageItems,
  onRefresh,
  onAddReceipt,
  onRecordWaste,
  onManageItems,
}: InventoryWorkspaceHeaderProps) {
  return (
    <header data-page-toolbar className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
      <div className="flex min-w-0 items-center gap-2">
        <DashboardPageMetrics />
        <span className="hidden text-[10px] text-muted-foreground sm:inline" aria-live="polite">
          {lastRefreshedAt
            ? `Updated ${lastRefreshedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
            : "Loading stock"}
        </span>
        {errorCount > 0 && (
          <Badge variant="outline" className="text-[10px] text-amber-700 dark:text-amber-300">
            {errorCount} issue{errorCount === 1 ? "" : "s"}
          </Badge>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <Button onClick={onAddReceipt} size="sm" className="gap-1.5">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add receipt
        </Button>
        <Button onClick={onRecordWaste} size="sm" variant="outline" className="gap-1.5">
          <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
          Record waste
        </Button>
        {canManageItems && (
          <Button onClick={onManageItems} size="sm" variant="outline" className="gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Manage items
          </Button>
        )}
        <Button
          onClick={onRefresh}
          variant="ghost"
          size="icon"
          disabled={loading}
          aria-label="Refresh inventory data"
          title="Refresh inventory data"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}
