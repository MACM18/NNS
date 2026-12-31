"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Cable, FileText, Loader2, Package, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
  const [input, setInput] = useState(query);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => setInput(query), [query]);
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

  const updateUrl = (next: { q?: string; type?: SearchType; page?: number }) => {
    const nextQuery = next.q ?? query;
    const nextType = next.type ?? type;
    const nextPage = next.page ?? 1;
    const search = new URLSearchParams();
    if (nextQuery.trim()) search.set("q", nextQuery.trim());
    if (nextType !== "all") search.set("type", nextType);
    if (nextPage > 1) search.set("page", String(nextPage));
    router.push(`/dashboard/search${search.size ? `?${search}` : ""}`);
  };

  return <div className="w-full min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <div><h1 className="text-lg font-semibold tracking-tight">Search</h1><p className="text-xs text-muted-foreground">Find line, invoice, and inventory records.</p></div>
      <Link href="/dashboard"><Button variant="outline" size="sm" className="h-8"><ArrowLeft className="mr-1.5 h-3.5 w-3.5" />Dashboard</Button></Link>
    </div>

    <form onSubmit={event => { event.preventDefault(); updateUrl({ q: input }); }} className="flex gap-2">
      <div className="relative min-w-0 flex-1"><Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input autoFocus value={input} onChange={event => setInput(event.target.value)} className="h-10 pl-8" placeholder="Phone, customer, address, DP, invoice, or item" /></div>
      <Button type="submit" className="h-10">Search</Button>
    </form>

    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter result type">
      {filters.map(filter => <Button key={filter.value} type="button" size="sm" variant={type === filter.value ? "secondary" : "ghost"} className="h-8" aria-pressed={type === filter.value} onClick={() => updateUrl({ type: filter.value })}>{filter.label}</Button>)}
    </div>

    {query.trim().length < 2 ? <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Enter at least 2 characters to search.</CardContent></Card> : loading ? <Card><CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Searching records…</CardContent></Card> : error ? <Card><CardContent role="alert" className="py-12 text-center text-sm text-destructive">Search could not load. Please try again.</CardContent></Card> : response && <>
      <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{response.meta.total.toLocaleString()} {type === "all" ? "records" : `${filterLabel(type).toLowerCase()} records`} found</span><span>Page {response.meta.page}</span></div>
      {response.data.length ? <div className="grid gap-2 sm:grid-cols-2">
        {response.data.map(result => <Link key={`${result.type}-${result.id}`} href={`/dashboard/search/details/${result.type}/${result.id}`} className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card className="h-full transition-colors group-hover:border-primary/40"><CardContent className="flex min-w-0 items-start gap-3 p-3">
            <span className="rounded-md bg-primary/10 p-2 text-primary">{result.type === "line" ? <Cable className="h-4 w-4" /> : result.type === "invoice" ? <FileText className="h-4 w-4" /> : <Package className="h-4 w-4" />}</span>
            <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="truncate text-sm font-semibold">{result.title}</span><Badge variant="secondary" className="text-[10px]">{filterLabel(result.type)}</Badge></span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{result.subtitle}</span><span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{result.description}</span></span>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </CardContent></Card>
        </Link>)}
      </div> : <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No matching records. Try a shorter or different search.</CardContent></Card>}
      {response.meta.truncated && <p className="text-xs text-amber-700 dark:text-amber-300">Many records match this query. Add more characters to narrow the results.</p>}
      {response.meta.total > response.meta.limit && <div className="flex items-center justify-center gap-2 pt-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => updateUrl({ page: page - 1 })}><ArrowLeft className="mr-1.5 h-3.5 w-3.5" />Previous</Button><Button variant="outline" size="sm" disabled={page * response.meta.limit >= response.meta.total} onClick={() => updateUrl({ page: page + 1 })}>Next<ArrowRight className="ml-1.5 h-3.5 w-3.5" /></Button></div>}
    </>}
  </div>;
}

function filterLabel(value: string) { return filters.find(filter => filter.value === value)?.label || value; }

export default function SearchPage() {
  return <Suspense fallback={<div className="py-10 text-center text-sm text-muted-foreground">Loading search…</div>}><SearchPageContent /></Suspense>;
}
