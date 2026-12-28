"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import {
  Cable,
  FileText,
  Package,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";

interface QuickAction {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  color: string;
  bgColor: string;
}

const actions: QuickAction[] = [
  {
    title: "Add Line",
    description: "New fiber line details",
    icon: Cable,
    href: "/dashboard/lines",
    color: "text-blue-500",
    bgColor: "bg-blue-500/10 group-hover:bg-blue-500/20",
  },
  {
    title: "Reports",
    description: "Generate monthly report",
    icon: FileText,
    href: "/dashboard/reports",
    color: "text-green-500",
    bgColor: "bg-green-500/10 group-hover:bg-green-500/20",
  },
  {
    title: "Inventory",
    description: "Update stock levels",
    icon: Package,
    href: "/dashboard/inventory",
    color: "text-amber-500",
    bgColor: "bg-amber-500/10 group-hover:bg-amber-500/20",
  },
];

export function QuickActions() {
  const router = useRouter();

  return (
    <Card className="glass-card h-full min-w-0 hover:shadow-md transition-shadow duration-300">
      <CardHeader className="p-3 pb-1.5">
        <CardTitle className="text-[11px] font-bold uppercase tracking-[0.12em]">Quick actions</CardTitle>
        <CardDescription className="text-[10px]">Common tasks and shortcuts</CardDescription>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="flex flex-col gap-1.5">
          {actions.map((action) => (
            <button
              key={action.title}
              onClick={() => router.push(action.href)}
              className="group flex w-full items-center justify-between rounded-lg border border-border/50 p-2 text-left transition-colors hover:border-border hover:bg-muted/40"
            >
              <div className="flex min-w-0 items-center gap-2">
                <div className={`shrink-0 rounded-lg p-1.5 ${action.bgColor} transition-colors duration-200`}>
                  <action.icon className={`h-4 w-4 ${action.color}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold leading-none text-foreground">
                    {action.title}
                  </p>
                  <p className="mt-1 truncate text-[10px] leading-none text-muted-foreground">
                    {action.description}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground/55 group-hover:text-foreground group-hover:translate-x-0.5 transition-all duration-200 shrink-0" />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
