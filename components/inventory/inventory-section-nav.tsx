"use client";

import { Boxes, FileText, Layers3, Package, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";

type InventoryTab = "stock" | "invoices" | "drums" | "waste" | "material-balance";

interface InventorySectionNavProps {
  counts: Record<InventoryTab, number>;
}

const sections = [
  { value: "stock" as const, label: "Stock", description: "Availability and reorder health", icon: Package },
  { value: "invoices" as const, label: "Receipts", description: "Manual and free-issued records", icon: FileText },
  { value: "drums" as const, label: "Drums", description: "Cable capacity and usage", icon: Layers3 },
  { value: "waste" as const, label: "Waste", description: "Loss and damage history", icon: TrendingDown },
  { value: "material-balance" as const, label: "Material Balance", description: "Google Sheet reconciliation", icon: Boxes },
];

export function InventorySectionNav({ counts }: InventorySectionNavProps) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
      <TabsList data-inventory-section-tabs aria-label="Inventory sections" className="grid h-auto min-w-[620px] grid-cols-5 gap-1 rounded-xl border border-border/60 bg-muted/50 p-1 shadow-xs sm:min-w-0">
        {sections.map(({ value, label, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="group h-9 min-w-0 justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs sm:gap-2 sm:px-3 sm:text-sm"
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
            {counts[value] > 0 && <Badge variant="secondary" className="h-4 min-w-4 shrink-0 px-1 text-[9px] tabular-nums group-data-[state=active]:border-primary-foreground/20 group-data-[state=active]:bg-primary-foreground/15 group-data-[state=active]:text-primary-foreground">{counts[value]}</Badge>}
          </TabsTrigger>
        ))}
      </TabsList>
    </div>
  );
}
