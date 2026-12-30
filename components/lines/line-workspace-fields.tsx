"use client";

import type { ReactNode } from "react";
import { Cable, Calculator, MapPin, Package, Router, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Values = Record<string, string | number>;
interface Props {
  values: Values;
  readOnly: boolean;
  creating: boolean;
  section: number;
  onSectionChange: (section: number) => void;
  onChange: (field: string, value: string) => void;
  dpError: string;
  drumControl: ReactNode;
  workers?: Array<{ id: string; full_name: string }>;
  onManageTeam?: () => void;
}

const materialGroups = [
  { title: "Hardware", fields: [
    ["retainers", "Retainers"], ["l_hook", "L Hook"], ["nut_bolt", "Nut & Bolt"],
    ["top_bolt", "Top Bolt"], ["c_hook", "C Hook"], ["u_clip", "U Clip"],
    ["concrete_nail", "Concrete Nail"], ["roll_plug", "Roll Plug"], ["screw_nail", "Screw Nail"],
  ] },
  { title: "Fiber & network", fields: [
    ["fiber_rosette", "Fiber Rosette"], ["s_rosette", "S Rosette"], ["fac", "FAC"],
    ["rj45", "RJ45"], ["rj11", "RJ11"], ["rj12", "RJ12"], ["socket", "Socket"], ["bend", "Bend"],
  ] },
  { title: "Cable & fittings", fields: [
    ["internal_wire", "Internal Wire (m)"], ["cat5", "Cat 5 (m)"], ["casing", "Casing (m)"],
    ["conduit", "Conduit (m)"], ["c_tie", "C Tie"], ["c_clip", "C Clip"], ["tag_tie", "Tag Tie"],
    ["flexible", "Flexible"], ["pole_67", "6.7 m Pole"], ["pole", "5.6 m Pole"],
  ] },
];

export function LineWorkspaceFields({ values, readOnly, creating, section, onSectionChange, onChange, dpError, drumControl, workers, onManageTeam }: Props) {
  const field = (key: string, label: string, options: { type?: string; required?: boolean; min?: number; step?: string; multiline?: boolean; hint?: string } = {}) => {
    const powerWarning = (key === "power_dp" || key === "power_inbox") && Number(values[key]) >= 30;
    const id = `line-workspace-${key}`;
    const common = {
      id,
      value: values[key] ?? "",
      readOnly,
      required: options.required,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(key, key === "ont_serial" || key === "stb_serial" ? event.target.value.toUpperCase() : event.target.value),
      "aria-invalid": key === "dp" ? Boolean(dpError) : powerWarning,
      className: cn("line-workspace-input", powerWarning && "border-amber-500/50 bg-amber-500/5 text-amber-800 dark:text-amber-200"),
    };
    return <div key={key} className="min-w-0 space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      {options.multiline ? <Textarea {...common} rows={2} /> : <Input {...common} type={options.type ?? "text"} min={options.min} step={options.step} />}
      {key === "dp" && dpError && <p role="alert" className="text-xs text-destructive">{dpError}</p>}
      {powerWarning && <p className="text-xs text-amber-700 dark:text-amber-300">Power must be below 30 for a new line.</p>}
      {options.hint && <p className="text-[11px] text-muted-foreground">{options.hint}</p>}
    </div>;
  };

  return <>
    <nav aria-label="Line sections" className="sticky top-0 z-10 mb-3 grid grid-cols-3 gap-1 rounded-lg border bg-background p-1 lg:hidden">
      {[["Details", MapPin], ["Cable", Cable], ["Materials", Package]].map(([title, Icon], index) => {
        const SectionIcon = Icon as typeof MapPin;
        return <Button key={String(title)} type="button" size="sm" variant={section === index ? "secondary" : "ghost"} aria-pressed={section === index} onClick={() => onSectionChange(index)} className="min-w-0 gap-1.5"><SectionIcon className="h-3.5 w-3.5" />{String(title)}</Button>;
      })}
    </nav>
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      <section data-line-step="0" className={cn("line-workspace-section", section !== 0 && "hidden lg:block")}>
        <div className="line-workspace-section-heading"><MapPin className="h-4 w-4" /><h3>Customer & installation</h3><span>01</span></div>
        <div className="space-y-3 p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {field("phone_number", "Phone number", { required: true })}
            {field("date", "Installation date", { type: "date", required: creating })}
          </div>
          {field("name", "Customer", { required: creating })}
          {field("address", "Address", { multiline: true, required: creating })}
          {field("dp", "Distribution point (DP)", { required: creating })}
          <div className="grid grid-cols-2 gap-3">
            {field("power_dp", "DP power", { type: "number", step: "0.01", required: creating })}
            {field("power_inbox", "Inbox power", { type: "number", step: "0.01", required: creating })}
          </div>
          <div className="border-t pt-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold"><Router className="h-3.5 w-3.5 text-primary" />Devices</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("ont_serial", "ONT serial")}{field("stb_serial", "STB serial")}
              {field("voice_test_no", "Voice test number")}
            </div>
          </div>
          <div className="border-t pt-3">
            <div className="mb-2 flex items-center justify-between gap-2"><h4 className="flex items-center gap-1.5 text-xs font-semibold"><Users className="h-3.5 w-3.5 text-primary" />Assigned team</h4>
              {onManageTeam && <Button type="button" size="sm" variant="outline" disabled={readOnly} onClick={onManageTeam}>Manage team</Button>}
            </div>
            <div className="flex flex-wrap gap-2">
              {workers?.length ? workers.map((worker) => <span key={worker.id} className="flex max-w-full items-center gap-1.5 rounded-md bg-primary/5 px-2 py-1 text-xs"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{worker.full_name?.charAt(0)}</span><span className="break-words">{worker.full_name}</span></span>) : <p className="text-xs text-muted-foreground">{creating ? "Assign a team after creating this line." : "No workers assigned."}</p>}
            </div>
          </div>
        </div>
      </section>
      <section data-line-step="1" className={cn("line-workspace-section", section !== 1 && "hidden lg:block")}>
        <div className="line-workspace-section-heading"><Cable className="h-4 w-4" /><h3>Cable & drum</h3><span>02</span></div>
        <div className="space-y-4 p-3 sm:p-4">
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-primary/15 bg-primary/5 p-3">
            {[["F1", values.f1], ["G1", values.g1], ["Total", values.total_cable]].map(([label, value]) => <div key={String(label)} className="min-w-0"><p className="text-[11px] font-medium text-muted-foreground">{label} length</p><p className="break-words text-lg font-semibold tabular-nums text-primary">{Number(value || 0).toFixed(2)}<span className="ml-1 text-xs font-normal">m</span></p></div>)}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {field("cable_start", "Start (m)", { type: "number", step: "0.01", required: creating })}
            {field("cable_middle", "Middle (m)", { type: "number", step: "0.01", required: creating })}
            {field("cable_end", "End (m)", { type: "number", step: "0.01", required: creating })}
          </div>
          <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground"><Calculator className="mt-0.5 h-3 w-3 shrink-0" />F1 = |Start − Middle| · G1 = |Middle − End|</p>
          {field("wastage_input", "Wastage (m)", { type: "number", step: "0.01" })}
          <div className="border-t pt-3">{drumControl}</div>
        </div>
      </section>
      <section data-line-step="2" className={cn("line-workspace-section lg:col-span-2", section !== 2 && "hidden lg:block")}>
        <div className="line-workspace-section-heading"><Package className="h-4 w-4" /><h3>Materials used</h3><span>03</span></div>
        <div className="space-y-4 p-3 sm:p-4">
          {materialGroups.map((group) => <div key={group.title}>
            <h4 className="mb-2 text-xs font-semibold text-muted-foreground">{group.title}</h4>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {group.fields.map(([key, label]) => field(key, label, { type: "number", min: 0, step: ["internal_wire", "cat5", "casing", "conduit"].includes(key) ? "0.01" : "1", hint: key === "nut_bolt" ? "Auto: ½ of L Hook" : key === "screw_nail" ? "Auto: same as Roll Plug" : undefined }))}
            </div>
          </div>)}
        </div>
      </section>
    </div>
  </>;
}
