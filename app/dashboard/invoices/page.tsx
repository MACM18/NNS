"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FilePlus2, FileText, Pencil, RefreshCw, Search, Settings } from "lucide-react";
import { AuthWrapper } from "@/components/auth/auth-wrapper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompanySettingsModal } from "@/components/modals/company-settings-modal";
import type { InvoiceRecordForPdf } from "@/components/invoice/invoice-pdf-preview-dialog";
import { PricingSchedulePanel } from "@/components/settings/pricing-schedule-panel";
import { InvoiceRatioSettings } from "@/components/settings/invoice-ratio-settings";
import { TableSkeleton } from "@/components/skeletons/table-skeleton";
import { useAuth } from "@/contexts/auth-context";
import { useNotification } from "@/contexts/notification-context";
import { formatMonthlyInvoiceDisplayNumber } from "@/lib/monthly-report-pdf";
import { DashboardPageMetrics, useDashboardHeaderMetrics } from "@/contexts/dashboard-header-context";

type InvoiceRecord = InvoiceRecordForPdf;

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function InvoicesPage() {
  const { user, role } = useAuth();
  const router = useRouter();
  const { addNotification } = useNotification();
  const canManage = ["admin", "moderator", "superadmin"].includes(String(role || "").toLowerCase());
  const canEditSettings = ["admin", "moderator", "superadmin"].includes(String(role || "").toLowerCase());
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("all");
  const [year, setYear] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("invoices");

  const fetchInvoices = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const params = new URLSearchParams({ types: "A,B", limit: "50", page: String(page) });
      if (search.trim()) params.set("search", search.trim());
      if (month !== "all" && year !== "all") {
        params.set("month", month);
        params.set("year", year);
      }
      const response = await fetch(`/api/invoices?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load invoices.");
      setInvoices(result.data || []);
      setPagination({ total: Number(result.pagination?.total || 0), totalPages: Math.max(1, Number(result.pagination?.totalPages || 1)) });
    } catch (error) {
      addNotification({ title: "Could not load invoices", message: error instanceof Error ? error.message : "Try again.", type: "error", category: "system" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [addNotification, month, year, search, page]);

  useEffect(() => { if (user) void fetchInvoices(); }, [user, fetchInvoices]);

  const years = Array.from(new Set([...Array.from({ length: 6 }, (_, index) => new Date().getFullYear() - index), ...invoices.map(invoice => invoice.year).filter(Boolean)])).sort((a, b) => b - a);
  const openInvoice = (invoice: InvoiceRecord) => router.push(`/dashboard/invoices/${invoice.id}`);
  useDashboardHeaderMetrics("invoices", [
    { label: "Invoices", value: loading ? "—" : pagination.total, icon: "rows" },
    { label: "Showing", value: loading ? "—" : invoices.length, icon: "activity" },
  ]);

  if (!user) return <AuthWrapper />;

  return (
    <div className="min-h-full w-full min-w-0 space-y-5 px-1 sm:px-2">
      <header data-page-toolbar className="flex flex-col gap-4 border-b pb-5 md:flex-row md:items-end md:justify-between">
        <DashboardPageMetrics />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link href="/dashboard/invoices/analytics"><FileText className="mr-2 h-4 w-4" />Analytics</Link></Button>
          {canEditSettings && <Button variant="outline" onClick={() => setActiveTab("settings")}><Settings className="mr-2 h-4 w-4" />Invoice settings</Button>}
          {canManage && <Button onClick={() => router.push("/dashboard/invoices/create")}><FilePlus2 className="mr-2 h-4 w-4" />Create invoices</Button>}
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="invoices">Invoice archive</TabsTrigger>
          {canEditSettings && <TabsTrigger value="settings">Pricing & company details</TabsTrigger>}
        </TabsList>
        <TabsContent value="invoices" className="mt-4">
          <Card className="w-full border-border/70 shadow-sm">
            <CardHeader className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" />Service invoice records</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">A and B invoices are stored with the reviewed line and pricing snapshots.</p>
              </div>
              <div className="grid w-full gap-2 sm:grid-cols-[minmax(180px,1fr)_150px_130px_auto] lg:w-auto">
                <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search invoice number" className="pl-9" /></div>
                <Select value={month} onValueChange={value => { setMonth(value); setPage(1); }}><SelectTrigger><SelectValue placeholder="Month" /></SelectTrigger><SelectContent><SelectItem value="all">All months</SelectItem>{months.map((name, index) => <SelectItem key={name} value={String(index + 1)}>{name}</SelectItem>)}</SelectContent></Select>
                <Select value={year} onValueChange={value => { setYear(value); setPage(1); }}><SelectTrigger><SelectValue placeholder="Year" /></SelectTrigger><SelectContent><SelectItem value="all">All years</SelectItem>{years.map(value => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent></Select>
                <Button variant="outline" onClick={() => void fetchInvoices(true)} disabled={refreshing}><RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />Refresh</Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? <div className="p-5"><TableSkeleton columns={7} rows={8} /></div> : invoices.length === 0 ? (
                <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center"><div className="mb-4 rounded-full bg-primary/10 p-4"><FileText className="h-7 w-7 text-primary" /></div><h2 className="font-medium">No invoices found</h2><p className="mt-1 max-w-md text-sm text-muted-foreground">Choose a month and create a reviewed A/B invoice pair to get started.</p>{canManage && <Button className="mt-4" onClick={() => router.push("/dashboard/invoices/create")}><FilePlus2 className="mr-2 h-4 w-4" />Create invoices</Button>}</div>
              ) : (
                <>
                <div className="hidden w-full overflow-x-auto md:block">
                  <Table className="w-full table-fixed">
                    <TableHeader><TableRow className="bg-muted/50"><TableHead className="w-[25%]">Invoice number</TableHead><TableHead className="w-[10%]">Type</TableHead><TableHead className="w-[17%]">Job month</TableHead><TableHead className="w-[14%]">Invoice date</TableHead><TableHead className="w-[10%] text-right">Lines</TableHead><TableHead className="w-[14%] text-right">Invoice amount</TableHead><TableHead className="w-[10%] text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>{invoices.map(invoice => (
                      <TableRow key={invoice.id} className="cursor-pointer hover:bg-muted/30 [&>td]:align-middle" tabIndex={0} aria-label={`View invoice ${invoice.invoice_number}`} onClick={() => openInvoice(invoice)} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openInvoice(invoice); } }}>
                        <TableCell className="font-mono text-xs sm:text-sm">{invoice.month && invoice.year ? formatMonthlyInvoiceDisplayNumber(invoice.year, invoice.month) : invoice.invoice_number}</TableCell>
                        <TableCell><Badge variant={invoice.invoice_type === "A" ? "default" : "secondary"}>Invoice {invoice.invoice_type}</Badge></TableCell>
                        <TableCell>{invoice.job_month}</TableCell>
                        <TableCell>{invoice.invoice_date ? new Date(`${invoice.invoice_date}T00:00:00`).toLocaleDateString() : "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{invoice.line_count}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">LKR {Number(invoice.total_amount || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right"><div className="flex items-center justify-end">{canManage && <Button size="sm" variant="outline" onClick={event => { event.stopPropagation(); router.push(`/dashboard/invoices/${invoice.id}/edit`); }}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>}</div></TableCell>
                      </TableRow>
                    ))}</TableBody>
                  </Table>
                  <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                    <span>{pagination.total === 0 ? "No records" : `Showing ${(page - 1) * 50 + 1}–${Math.min(page * 50, pagination.total)} of ${pagination.total} invoices`}</span>
                    <div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={page >= pagination.totalPages || loading} onClick={() => setPage(current => current + 1)}>Next</Button></div>
                  </div>
                </div>
                <div className="space-y-3 p-3 md:hidden">
                  {invoices.map(invoice => {
                    const displayNumber = invoice.month && invoice.year
                      ? formatMonthlyInvoiceDisplayNumber(invoice.year, invoice.month)
                      : invoice.invoice_number;
                    const invoiceDate = invoice.invoice_date
                      ? new Date(`${invoice.invoice_date}T00:00:00`).toLocaleDateString()
                      : "—";
                    return <article key={invoice.id} role="link" tabIndex={0} aria-label={`View invoice ${invoice.invoice_number}`} onClick={() => openInvoice(invoice)} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openInvoice(invoice); } }} className="min-w-0 cursor-pointer rounded-xl border bg-card p-3 shadow-sm transition-colors hover:border-primary/30">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-medium leading-relaxed [overflow-wrap:anywhere]">{displayNumber}</p>
                          <p className="mt-1 text-sm font-semibold">{invoice.job_month}</p>
                        </div>
                        <Badge className="shrink-0" variant={invoice.invoice_type === "A" ? "default" : "secondary"}>Invoice {invoice.invoice_type}</Badge>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                        <div><p className="text-muted-foreground">Invoice date</p><p className="mt-0.5 font-medium">{invoiceDate}</p></div>
                        <div className="text-right"><p className="text-muted-foreground">Lines</p><p className="mt-0.5 font-medium tabular-nums">{invoice.line_count}</p></div>
                        <div className="col-span-2"><p className="text-muted-foreground">Invoice amount</p><p className="mt-0.5 break-words font-semibold tabular-nums">LKR {Number(invoice.total_amount || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 })}</p></div>
                      </div>
                      <div className="mt-3 flex justify-end border-t pt-3">
                        {canManage && <Button size="sm" variant="outline" onClick={event => { event.stopPropagation(); router.push(`/dashboard/invoices/${invoice.id}/edit`); }}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>}
                      </div>
                    </article>;
                  })}
                  <div className="flex flex-col gap-3 border-t px-1 py-3 text-sm text-muted-foreground">
                    <span>{pagination.total === 0 ? "No records" : `Showing ${(page - 1) * 50 + 1}–${Math.min(page * 50, pagination.total)} of ${pagination.total} invoices`}</span>
                    <div className="flex gap-2"><Button className="flex-1" size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)}>Previous</Button><Button className="flex-1" size="sm" variant="outline" disabled={page >= pagination.totalPages || loading} onClick={() => setPage(current => current + 1)}>Next</Button></div>
                  </div>
                </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        {canEditSettings && <TabsContent value="settings" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:from-sky-950/25 dark:via-card dark:to-indigo-950/20">
            <div className="min-w-0"><div className="text-sm font-semibold">Invoice preferences</div><p className="mt-1 text-sm text-muted-foreground">Manage invoice allocation, service rates, and the company details printed on every new invoice.</p></div>
            <Button variant="outline" className="shrink-0 bg-background" onClick={() => setSettingsOpen(true)}><Settings className="mr-2 h-4 w-4" />Company & bank details</Button>
          </div>
          <InvoiceRatioSettings />
          <PricingSchedulePanel canManage={canManage} />
        </TabsContent>}
      </Tabs>
      <CompanySettingsModal open={settingsOpen} onOpenChange={setSettingsOpen} onSuccess={() => void fetchInvoices(true)} />
    </div>
  );
}
