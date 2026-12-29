"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Activity, Check, ClipboardList, Clock3, Package, UsersRound, WalletCards } from "lucide-react";

export type DashboardMetricIcon = "rows" | "check" | "clock" | "users" | "money" | "activity" | "package";

export interface DashboardHeaderMetric {
  label: string;
  value: string | number;
  icon: DashboardMetricIcon;
}

interface DashboardHeaderContextValue {
  metrics: DashboardHeaderMetric[];
  setPageMetrics: (source: string, metrics: DashboardHeaderMetric[]) => void;
  clearPageMetrics: (source: string) => void;
}

const DashboardHeaderContext = createContext<DashboardHeaderContextValue | null>(null);

export function DashboardHeaderProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<{ source: string; metrics: DashboardHeaderMetric[] } | null>(null);
  const setPageMetrics = useCallback((source: string, metrics: DashboardHeaderMetric[]) => {
    setActive((current) => {
      if (current?.source === source && JSON.stringify(current.metrics) === JSON.stringify(metrics)) return current;
      return { source, metrics };
    });
  }, []);
  const clearPageMetrics = useCallback((source: string) => {
    setActive((current) => current?.source === source ? null : current);
  }, []);

  const value = useMemo<DashboardHeaderContextValue>(() => ({
    metrics: active?.metrics ?? [],
    setPageMetrics,
    clearPageMetrics,
  }), [active, clearPageMetrics, setPageMetrics]);

  return <DashboardHeaderContext.Provider value={value}>{children}</DashboardHeaderContext.Provider>;
}

export function useDashboardHeaderMetrics(source: string, metrics: DashboardHeaderMetric[]) {
  const context = useContext(DashboardHeaderContext);
  const setPageMetrics = context?.setPageMetrics;
  const clearPageMetrics = context?.clearPageMetrics;
  const serialized = JSON.stringify(metrics);

  useEffect(() => {
    if (!setPageMetrics || !clearPageMetrics) return;
    setPageMetrics(source, JSON.parse(serialized) as DashboardHeaderMetric[]);
    return () => clearPageMetrics(source);
  }, [clearPageMetrics, serialized, setPageMetrics, source]);
}

export function useDashboardHeader() {
  return useContext(DashboardHeaderContext);
}

export function DashboardPageMetrics() {
  const metrics = useDashboardHeader()?.metrics ?? [];
  if (metrics.length === 0) return null;

  return (
    <div data-page-metrics className="flex min-w-0 flex-wrap items-center gap-1.5">
      {metrics.map((metric) => {
        const MetricIcon = metric.icon === "check" ? Check
          : metric.icon === "clock" ? Clock3
            : metric.icon === "users" ? UsersRound
              : metric.icon === "money" ? WalletCards
                : metric.icon === "activity" ? Activity
                  : metric.icon === "package" ? Package : ClipboardList;
        return (
          <span key={`${metric.label}-${metric.value}`} title={`${metric.label}: ${metric.value}`} className="inline-flex h-6 min-w-0 items-center gap-1 rounded border bg-muted/40 px-1.5 text-[10px] leading-none text-muted-foreground">
            <MetricIcon className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{metric.label}</span>
            <span className="font-semibold tabular-nums text-foreground">{metric.value}</span>
          </span>
        );
      })}
    </div>
  );
}
