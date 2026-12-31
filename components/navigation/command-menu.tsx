"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck, Calculator, Cable, FileText, LayoutDashboard, Loader2,
  Package, PlusCircle, RefreshCw, Search, Settings, User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup,
  CommandItem, CommandSeparator,
} from "@/components/ui/command";

interface CommandMenuProps { onAddLine: () => void }
interface SearchResult {
  id: string;
  type: "line" | "invoice" | "inventory";
  title: string;
  subtitle: string;
  description: string;
}

const recordLabels: Record<SearchResult["type"], string> = {
  line: "Line",
  invoice: "Invoice",
  inventory: "Inventory",
};

export function CommandMenu({ onAddLine }: CommandMenuProps) {
  const [open, setOpen] = useState(false);
  const [recordQuery, setRecordQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen(value => !value);
      }
    };
    const handleTrigger = () => setOpen(true);
    document.addEventListener("keydown", down);
    window.addEventListener("trigger-command-menu", handleTrigger);
    return () => {
      document.removeEventListener("keydown", down);
      window.removeEventListener("trigger-command-menu", handleTrigger);
    };
  }, []);

  useEffect(() => {
    if (!open || recordQuery.trim().length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(false);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(recordQuery.trim())}&limit=7`, { signal: controller.signal });
        if (!response.ok) throw new Error("Search failed");
        const body = await response.json();
        setResults(Array.isArray(body.data) ? body.data : []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setResults([]);
          setSearchError(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, recordQuery]);

  const runCommand = (action: () => void) => { setOpen(false); action(); };
  const openRecord = (result: SearchResult) => runCommand(() => router.push(`/dashboard/search/details/${result.type}/${result.id}`));
  const viewAll = () => runCommand(() => router.push(`/dashboard/search?q=${encodeURIComponent(recordQuery.trim())}`));

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Find a page or action..." />
      <CommandList className="max-h-[34vh]">
        <CommandEmpty>No matching pages or actions.</CommandEmpty>
        <CommandGroup heading="Pages & Navigation">
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard"))}><LayoutDashboard className="mr-2 h-4 w-4" /><span>Dashboard Overview</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/lines"))}><Cable className="mr-2 h-4 w-4" /><span>Lines Details & Mapping</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/daily-book"))}><BookOpenCheck className="mr-2 h-4 w-4" /><span>Daily Book</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/inventory"))}><Package className="mr-2 h-4 w-4" /><span>Inventory Management</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/invoices"))}><FileText className="mr-2 h-4 w-4" /><span>Invoices & Billing</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/payroll"))}><Calculator className="mr-2 h-4 w-4" /><span>Worker Payroll</span></CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Actions & Shortcuts">
          <CommandItem onSelect={() => runCommand(onAddLine)}><PlusCircle className="mr-2 h-4 w-4 text-primary" /><span className="font-medium text-primary">Add New Line Detail</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/integrations"))}><RefreshCw className="mr-2 h-4 w-4" /><span>Sync Google Sheets</span></CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Settings & Account">
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/profile"))}><User className="mr-2 h-4 w-4" /><span>My Profile</span></CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard/settings"))}><Settings className="mr-2 h-4 w-4" /><span>System Settings</span></CommandItem>
        </CommandGroup>
      </CommandList>

      <section className="border-t px-3 pb-3 pt-2" aria-label="Search records">
        <label htmlFor="global-record-search" className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Search className="h-3.5 w-3.5" /> Search records
        </label>
        <Input id="global-record-search" autoComplete="off" value={recordQuery} onChange={event => setRecordQuery(event.target.value)} placeholder="Phone, customer, DP, invoice, or item" />
        <div className="mt-2 max-h-[30vh] overflow-y-auto">
          {recordQuery.trim().length < 2 ? <p className="px-2 py-2 text-xs text-muted-foreground">Enter at least 2 characters to find lines, invoices, and inventory.</p> : searching ? <p className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Searching records…</p> : searchError ? <p role="status" className="px-2 py-3 text-xs text-destructive">Search could not load. Try again.</p> : results.length ? <div className="space-y-1">
            {results.map(result => <button key={`${result.type}-${result.id}`} type="button" onClick={() => openRecord(result)} className="flex w-full min-w-0 items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="mt-0.5 rounded bg-primary/10 p-1 text-primary">{result.type === "line" ? <Cable className="h-3.5 w-3.5" /> : result.type === "invoice" ? <FileText className="h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}</span>
              <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-xs font-semibold">{result.title}</span><Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[10px]">{recordLabels[result.type]}</Badge></span><span className="block truncate text-[11px] text-muted-foreground">{result.subtitle}</span><span className="block truncate text-[11px] text-muted-foreground">{result.description}</span></span>
            </button>)}
          </div> : <p className="px-2 py-3 text-xs text-muted-foreground">No matching records.</p>}
        </div>
        {recordQuery.trim().length >= 2 && <Button type="button" variant="outline" size="sm" className="mt-2 h-8 w-full justify-center" onClick={viewAll}>View all search results</Button>}
      </section>
    </CommandDialog>
  );
}
