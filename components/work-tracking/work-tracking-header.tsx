"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { DashboardPageMetrics } from "@/contexts/dashboard-header-context";

const tabs = [
  { label: "Calendar", href: "/dashboard/work-tracking" },
  { label: "Summary", href: "/dashboard/work-tracking/summary" },
  { label: "Analytics", href: "/dashboard/work-tracking/analytics" },
];

export function WorkTrackingHeader() {
  const pathname = usePathname();

  return (
      <div className='space-y-2'>
      {/* Page Header */}
      <div data-page-toolbar>
        <DashboardPageMetrics />
      </div>

      {/* Compact segmented tabs, matching the shared dashboard tab controls. */}
      <nav aria-label='Work tracking sections' className='inline-flex max-w-full flex-wrap items-center rounded-md bg-muted p-1 text-muted-foreground'>
        {tabs.map((tab) => {
          const isActive = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isActive
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
