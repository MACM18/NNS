"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Cable, FileText, Loader2, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type SearchType = "all" | "line" | "invoice" | "inventory";
interface SearchResult { id: string; type: Exclude<SearchType, "all">; title: string; subtitle: string; description: string }
interface SearchResponse { data: SearchResult[]; meta: { total: number; page: number; limit: number; truncated: boolean } }

const filters: Array<{ value: SearchType; label: string }> = [
  { value: "all", label: "All" }, { value: "line", label: "Lines" },
  { value: "invoice", label: "Invoices" }, { value: "inventory", label: "Inventory" },
];

function SearchPageContent() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get("q") || "";
  const requestedType = params.get("type") || "all";
  const type = filters.some(filter => filter.value === requestedType) ? requestedType as SearchType : "all";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) { setResponse(null); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetch(`/api/search?q=${encodeURIComponent(query)}&type=${type}&page=${page}&limit=25`, { signal: controller.signal })
      .then(async result => {
        if (!result.ok) throw new Error("Search failed");
        return await result.json() as SearchResponse;
      })
      .then(setResponse)
      .catch(() => { if (!controller.signal.aborted) { setResponse(null); setError(true); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, type, page]);

  const updateUrl = (next: { type?: SearchType; page?: number }) => {
    const search = new URLSearchParams();
    if (query.trim()) search.set("q", query.trim());
    const nextType = next.type ?? type;
    if (nextType !== "all") search.set("type", nextType);
    const nextPage = next.page ?? 1;
    if (nextPage > 1) search.set("page", String(nextPage));
    router.push(`/dashboard/search${search.size ? `?${search}` : ""}`);
  };

  return <div className="w-full min-w-0 space-y-3">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
      <p className="min-w-0 truncate text-xs text-muted-foreground">Results for <span className="font-medium text-foreground">{query ? `“${query}”` : "your search"}</span></p>
      <Link href="/dashboard"><Button variant="outline" size="sm" className="h-7 px-2 text-xs"><ArrowLeft className="mr-1 h-3 w-3" />Dashboard</Button></Link>
    </div>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter result type">
      {filters.map(filter => <Button key={filter.value} type="button" size="sm" variant={type === filter.value ? "secondary" : "ghost"} className="h-7 px-2 text-xs" aria-pressed={type === filter.value} onClick={() => updateUrl({ type: filter.value })}>{filter.label}</Button>)}
    </div>

    {query.trim().length < 2 ? <div className="rounded-md border bg-card px-4 py-8 text-center text-sm text-muted-foreground">Use the search field in the top bar and enter at least 2 characters.</div> : loading ? <div className="flex items-center justify-center gap-2 rounded-md border bg-card py-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Searching records…</div> : error ? <div role="alert" className="rounded-md border border-destructive/30 bg-card px-4 py-8 text-center text-sm text-destructive">Search could not load. Please try again.</div> : response && <>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>{response.meta.total.toLocaleString()} {type === "all" ? "records" : `${filterLabel(type).toLowerCase()} records`} found</span><span>Page {response.meta.page}</span></div>
      {response.data.length ? <div className="overflow-hidden rounded-md border bg-card">
        {response.data.map((result, index) => <Link key={`${result.type}-${result.id}`} href={`/dashboard/search/details/${result.type}/${result.id}`} className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className={`flex min-w-0 items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted/50 ${index < response.data.length - 1 ? "border-b" : ""}`}>
            <span className="shrink-0 rounded bg-primary/10 p-1.5 text-primary">{result.type === "line" ? <Cable className="h-3.5 w-3.5" /> : result.type === "invoice" ? <FileText className="h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}</span>
            <span className="min-w-0 flex-1"><span className="flex min-w-0 items-center gap-2"><span className="truncate text-xs font-semibold">{result.title}</span><Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[9px]">{filterLabel(result.type)}</Badge></span><span className="block truncate text-[11px] text-muted-foreground">{result.subtitle}</span><span className="block truncate text-[11px] text-muted-foreground">{result.description}</span></span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>
        </Link>)}
      </div> : <div className="rounded-md border bg-card px-4 py-8 text-center text-sm text-muted-foreground">No matching records. Try a shorter or different search.</div>}
      {response.meta.truncated && <p className="text-xs text-amber-700 dark:text-amber-300">Many records match this query. Add more characters to narrow the results.</p>}
      {response.meta.total > response.meta.limit && <div className="flex items-center justify-center gap-2 pt-2"><Button variant="outline" size="sm" className="h-7 text-xs" disabled={page <= 1} onClick={() => updateUrl({ page: page - 1 })}><ArrowLeft className="mr-1 h-3 w-3" />Previous</Button><Button variant="outline" size="sm" className="h-7 text-xs" disabled={page * response.meta.limit >= response.meta.total} onClick={() => updateUrl({ page: page + 1 })}>Next<ArrowRight className="ml-1 h-3 w-3" /></Button></div>}
    </>}
  </div>;
}

function filterLabel(value: string) { return filters.find(filter => filter.value === value)?.label || value; }

export default function SearchPage() {
  return <Suspense fallback={<div className="py-10 text-center text-sm text-muted-foreground">Loading search…</div>}><SearchPageContent /></Suspense>;
}
