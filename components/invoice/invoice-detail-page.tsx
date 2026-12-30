"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, FileText, Loader2, Pencil } from "lucide-react";
import { AuthWrapper } from "@/components/auth/auth-wrapper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { InvoiceRecordForPdf } from "@/components/invoice/invoice-pdf-preview-dialog";
import { useAuth } from "@/contexts/auth-context";
import { formatMonthlyInvoiceDisplayNumber, generateInvoicePdf, invoicePdfFilename } from "@/lib/monthly-report-pdf";

type CompanySettings = {
  company_name?: string;
  address?: string;
  contact_numbers?: string[];
  registered_number?: string;
  website?: string;
  bank_details?: { bank_name?: string; account_title?: string; account_number?: string; branch_code?: string; iban?: string };
};

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const { user, role } = useAuth();
  const router = useRouter();
  const canManage = ["admin", "moderator", "superadmin"].includes(String(role || "").toLowerCase());
  const [invoice, setInvoice] = useState<InvoiceRecordForPdf | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    void fetch(`/api/invoices/${encodeURIComponent(invoiceId)}`)
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not load this invoice.");
        const records = Array.isArray(payload.data) ? payload.data as InvoiceRecordForPdf[] : [];
        const selected = records.find(record => record.id === invoiceId);
        if (!selected) throw new Error("Invoice not found.");
        if (!cancelled) setInvoice(selected);
      })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load this invoice."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [invoiceId, user]);

  useEffect(() => {
    if (!invoice) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setPdfLoading(true);
    setPdfError(null);
    setPdfUrl(null);
    void (async () => {
      try {
        const response = await fetch("/api/settings/company");
        if (!response.ok) throw new Error("Could not load company details for this invoice.");
        const result = await response.json();
        const settings = (result.data || {}) as CompanySettings;
        const bank = settings.bank_details || {};
        const bytes = generateInvoicePdf({
          invoice: {
            invoiceNumber: invoice.invoice_number,
            invoiceType: invoice.invoice_type,
            invoiceDate: invoice.invoice_date || "",
            jobMonth: invoice.job_month,
            totalAmount: Number(invoice.total_amount || 0),
          },
          lines: (Array.isArray(invoice.line_details_snapshot) ? invoice.line_details_snapshot : []) as never,
          optionalItems: (Array.isArray(invoice.optional_items_snapshot) ? invoice.optional_items_snapshot : []) as never,
          pricingSnapshot: invoice.pricing_snapshot,
          invoiceContentSnapshot: invoice.invoice_content_snapshot,
          displayNumber: formatMonthlyInvoiceDisplayNumber(invoice.year, invoice.month),
          year: invoice.year,
          month: invoice.month,
          company: {
            name: settings.company_name || "NNS Enterprise",
            address: settings.address || "",
            contacts: Array.isArray(settings.contact_numbers) ? settings.contact_numbers : [],
            registeredNumber: settings.registered_number || "",
            website: settings.website || "",
            bank: {
              bankName: bank.bank_name || "",
              accountTitle: bank.account_title || "",
              accountNumber: bank.account_number || "",
              branchCode: bank.branch_code || "",
              iban: bank.iban || "",
            },
          },
        });
        objectUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
        if (!cancelled) setPdfUrl(objectUrl);
      } catch (cause) {
        if (!cancelled) setPdfError(cause instanceof Error ? cause.message : "Could not prepare this invoice PDF.");
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    })();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [invoice]);

  if (!user) return <AuthWrapper />;
  if (loading) return <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading invoice…</div>;
  if (error || !invoice) return <div className="mx-auto w-full max-w-4xl p-4"><Card className="space-y-4 p-6"><p role="alert" className="text-sm text-destructive">{error || "Invoice not found."}</p><Button variant="outline" onClick={() => router.push("/dashboard/invoices")}><ArrowLeft className="mr-2 h-4 w-4" />Back to invoices</Button></Card></div>;

  const displayNumber = formatMonthlyInvoiceDisplayNumber(invoice.year, invoice.month);
  const download = () => {
    if (!pdfUrl) return;
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = invoicePdfFilename(invoice.invoice_type, displayNumber);
    link.click();
  };

  return <div className="mx-auto flex min-h-full w-full min-w-0 max-w-[1600px] flex-col gap-3 px-1 pb-3 sm:px-2">
    <header data-page-toolbar className="flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Button variant="outline" size="icon" aria-label="Back to invoices" onClick={() => router.push("/dashboard/invoices")}><ArrowLeft className="h-4 w-4" /></Button>
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-lg font-semibold">Invoice {invoice.invoice_type}</h1><Badge variant={invoice.invoice_type === "A" ? "default" : "secondary"}>{invoice.invoice_type} allocation</Badge></div><p className="truncate font-mono text-xs text-muted-foreground">{displayNumber} · {invoice.job_month}</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canManage && <Button variant="outline" onClick={() => router.push(`/dashboard/invoices/${invoice.id}/edit`)}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>}
        <Button onClick={download} disabled={!pdfUrl}><Download className="mr-1.5 h-3.5 w-3.5" />Download PDF</Button>
      </div>
    </header>
    <div className="grid gap-2 text-xs sm:grid-cols-4">
      <div className="rounded-md border bg-card px-3 py-2"><span className="text-muted-foreground">Invoice date</span><p className="mt-0.5 font-medium">{invoice.invoice_date ? new Date(`${invoice.invoice_date}T00:00:00`).toLocaleDateString() : "—"}</p></div>
      <div className="rounded-md border bg-card px-3 py-2"><span className="text-muted-foreground">Job month</span><p className="mt-0.5 font-medium">{invoice.job_month}</p></div>
      <div className="rounded-md border bg-card px-3 py-2"><span className="text-muted-foreground">Service lines</span><p className="mt-0.5 font-medium tabular-nums">{invoice.line_count}</p></div>
      <div className="rounded-md border bg-card px-3 py-2"><span className="text-muted-foreground">Invoice amount</span><p className="mt-0.5 font-semibold tabular-nums">LKR {Number(invoice.total_amount || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 })}</p></div>
    </div>
    <Card className="min-h-[60vh] flex-1 overflow-hidden bg-slate-100 p-2 sm:p-3">
      {pdfLoading && <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Preparing invoice preview…</div>}
      {pdfError && <div role="alert" className="flex min-h-[60vh] items-center justify-center text-sm text-destructive">{pdfError}</div>}
      {pdfUrl && !pdfLoading && <iframe title={`Invoice ${invoice.invoice_type} PDF`} src={pdfUrl} className="h-[70vh] min-h-[480px] w-full rounded border bg-white shadow-sm" />}
      {!pdfLoading && !pdfError && !pdfUrl && <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground"><FileText className="h-4 w-4" />Invoice preview is unavailable.</div>}
    </Card>
  </div>;
}
