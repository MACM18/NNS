"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, FileSpreadsheet, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GoogleSheetAutoSyncSettings from "@/components/integrations/GoogleSheetAutoSyncSettings";
import { useAuth } from "@/contexts/auth-context";

const allowedRoles = ["admin", "moderator", "superadmin"];

export default function IntegrationsPage() {
  const { role, loading } = useAuth();
  const router = useRouter();
  const canManageMonthly = role?.toLowerCase() === "admin" || role?.toLowerCase() === "superadmin";

  useEffect(() => {
    if (!loading && role && !allowedRoles.includes(role.toLowerCase())) {
      router.push("/dashboard");
    }
  }, [role, loading, router]);

  if (loading) {
    return (
      <div className="grid animate-pulse gap-3 md:grid-cols-2">
        <div className="h-28 rounded-lg bg-muted" />
        <div className="h-28 rounded-lg bg-muted" />
      </div>
    );
  }

  if (!role || !allowedRoles.includes(role.toLowerCase())) return null;

  return (
    <div className="min-w-0 space-y-4">
      <div data-page-toolbar className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base font-semibold tracking-tight">Integrations</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Connections that keep NNS data in sync.
          </p>
        </div>
      </div>

      <section aria-label="Available integrations" className="grid items-start gap-3 md:grid-cols-2">
        <Card className="group border-border/80 transition-colors hover:border-primary/40">
          <CardContent className="flex min-h-[112px] items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold">Google Sheets</h2>
                <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">Available</Badge>
              </div>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
                Sync line and inventory records with the connected monthly sheets.
              </p>
            </div>
            <Button asChild size="sm" variant="outline" className="h-8 shrink-0 gap-1.5 px-2.5">
              <Link href="/dashboard/integrations/google-sheets">
                Manage <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-dashed bg-muted/20">
          <CardContent className="flex min-h-[112px] items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-dashed text-muted-foreground">
              <Plus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-muted-foreground">More integrations</h2>
                <Badge variant="outline" className="h-5 px-1.5 text-[10px] text-muted-foreground">Coming soon</Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Additional service connections will appear here.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="sheet-automation-heading" className="space-y-2.5">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-muted-foreground" />
          <div>
            <h2 id="sheet-automation-heading" className="text-sm font-semibold">Sheet automation</h2>
            <p className="text-[11px] text-muted-foreground">Manage recurring imports and monthly sheet preparation.</p>
          </div>
        </div>
        <GoogleSheetAutoSyncSettings canManageMonthly={canManageMonthly} />
      </section>
    </div>
  );
}
