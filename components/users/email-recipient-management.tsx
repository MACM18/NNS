"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Mail, Search, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";

type Category = { label: string; description: string };
type Recipient = {
  userId: string;
  fullName: string;
  role: string;
  loginEmail: string;
  profileEmail: string | null;
  notificationEmail: string;
  usesLoginEmail: boolean;
  emailNotifications: boolean;
  categories: Record<string, boolean>;
};

export function EmailRecipientManagement() {
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [categories, setCategories] = useState<Record<string, Category>>({});
  const [addressDrafts, setAddressDrafts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/users/email-recipients", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load email recipients.");
      const data = (result.recipients || []) as Recipient[];
      setRecipients(data);
      setCategories(result.categories || {});
      setAddressDrafts(Object.fromEntries(data.map((recipient) => [recipient.userId, recipient.profileEmail || ""])));
    } catch (error) {
      toast({ title: "Email recipients unavailable", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const saveChange = async (recipient: Recipient, key: string, values: Record<string, unknown>) => {
    setBusyKey(`${recipient.userId}:${key}`);
    try {
      const response = await fetch("/api/users/email-recipients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: recipient.userId, ...values }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save email settings.");
      toast({ title: "Email settings saved", description: `${recipient.fullName}'s settings were updated.` });
      await load();
    } catch (error) {
      toast({ title: "Could not save email settings", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusyKey("");
    }
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visible = recipients.filter((recipient) =>
    !normalizedQuery || [recipient.fullName, recipient.loginEmail, recipient.notificationEmail, recipient.role]
      .some((value) => value.toLowerCase().includes(normalizedQuery)),
  );

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5" />Email recipients</CardTitle>
          <CardDescription className="mt-1 max-w-3xl">
            Admin alerts use the profile notification email shown here. It can differ from the address used to sign in. Change the address or turn off email categories for an account; global email delivery controls remain in Settings.
          </CardDescription>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a user or address" className="pl-9" aria-label="Find a user or email address" />
        </div>
      </CardHeader>
      <CardContent>
        {loading ? <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading recipient settings…</div>
          : visible.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching users.</p>
          : <div className="space-y-3">
            {visible.map((recipient) => {
              const saving = busyKey.startsWith(`${recipient.userId}:`);
              return <section key={recipient.userId} className="rounded-xl border bg-card p-4">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{recipient.fullName}</h3>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize text-muted-foreground">{recipient.role}</span>
                    </div>
                    <p className="mt-1 break-all text-xs text-muted-foreground">Login email: {recipient.loginEmail}</p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Label htmlFor={`notification-email-${recipient.userId}`}>Notification email</Label>
                        <Input
                          id={`notification-email-${recipient.userId}`}
                          type="email"
                          value={addressDrafts[recipient.userId] ?? ""}
                          onChange={(event) => setAddressDrafts((current) => ({ ...current, [recipient.userId]: event.target.value }))}
                          placeholder={`Use login email: ${recipient.loginEmail}`}
                          disabled={saving}
                        />
                        <p className="text-xs text-muted-foreground">Blank uses the login email. This changes the profile notification address, not the login address.</p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="shrink-0"
                        disabled={saving || (addressDrafts[recipient.userId] ?? "") === (recipient.profileEmail || "")}
                        onClick={() => void saveChange(recipient, "address", { notificationEmail: addressDrafts[recipient.userId]?.trim() || null })}
                      >
                        {busyKey === `${recipient.userId}:address` ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Save address
                      </Button>
                    </div>
                  </div>
                  <div className="flex min-w-56 items-center justify-between gap-4 rounded-lg border bg-muted/20 p-3 xl:w-64">
                    <div><p className="text-sm font-medium">Email notifications</p><p className="text-xs text-muted-foreground">Master switch for this account</p></div>
                    <Switch checked={recipient.emailNotifications} disabled={saving} onCheckedChange={(enabled) => void saveChange(recipient, "master", { emailNotifications: enabled })} aria-label={`Email notifications for ${recipient.fullName}`} />
                  </div>
                </div>
                <details className="group mt-4 border-t pt-3">
                  <summary className="cursor-pointer select-none text-sm font-medium text-primary">Manage email categories</summary>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {Object.entries(categories).map(([key, info]) => <div key={key} className="flex min-h-16 items-center justify-between gap-3 rounded-lg border p-3">
                      <div className="min-w-0"><p className="text-sm font-medium">{info.label}</p><p className="text-xs text-muted-foreground">{info.description}</p></div>
                      <Switch checked={recipient.categories[key] ?? true} disabled={saving || !recipient.emailNotifications} onCheckedChange={(enabled) => void saveChange(recipient, key, { category: key, enabled })} aria-label={`${info.label} for ${recipient.fullName}`} />
                    </div>)}
                  </div>
                  {!recipient.emailNotifications && <p className="mt-2 text-xs text-muted-foreground">Enable the master switch before turning on individual categories.</p>}
                </details>
              </section>;
            })}
          </div>}
      </CardContent>
    </Card>
  );
}
