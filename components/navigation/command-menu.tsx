"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck, Calculator, Cable, FileText, LayoutDashboard,
  Package, PlusCircle, RefreshCw, Settings, User,
} from "lucide-react";
import {
  CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup,
  CommandItem, CommandSeparator,
} from "@/components/ui/command";

interface CommandMenuProps { onAddLine: () => void }
export function CommandMenu({ onAddLine }: CommandMenuProps) {
  const [open, setOpen] = useState(false);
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

  const runCommand = (action: () => void) => { setOpen(false); action(); };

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

    </CommandDialog>
  );
}
