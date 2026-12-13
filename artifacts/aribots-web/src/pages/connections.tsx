import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Activity,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Plug,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Webhook,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LogoTile, interfaceChips } from "@/components/connectors/logo-tile";
import {
  ACCESS_LABELS,
  CATEGORY_LABELS,
  METHOD_LABELS,
  type ConnectMethod,
  type ConnectorCategory,
  type ConnectorDef,
  type MethodKind,
} from "@connectors/catalog";

interface Connection {
  id: string;
  connectorId: string;
  method: MethodKind;
  label: string;
  status: "pending" | "connected" | "error";
  ariEnabled: boolean;
  config: Record<string, any>;
  storedSecrets: string[];
  webhookUrl: string;
  tokenExpiresAt: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

interface ConnectorEvent {
  id: string;
  kind: string;
  ok: boolean;
  detail: Record<string, unknown> | null;
  createdAt: string;
}

const CATALOG_KEY = ["/api/connectors/catalog"];
const CONNECTIONS_KEY = ["/api/connectors/connections"];

function errorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const json = raw.replace(/^\d{3}:\s*/, "");
  try {
    return JSON.parse(json).message || json;
  } catch {
    return json;
  }
}

function copy(text: string, toast: ReturnType<typeof useToast>["toast"], what: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast({ title: `${what} copied` }),
    () => toast({ title: "Copy failed", description: text }),
  );
}

const STATUS_STYLE: Record<Connection["status"], string> = {
  connected: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  pending: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  error: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900",
};
const STATUS_LABEL: Record<Connection["status"], string> = { connected: "Connected", pending: "Sign-in needed", error: "Needs attention" };

export default function ConnectionsPage() {
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const catalog = useQuery<{ connectors: ConnectorDef[]; callbackUrl: string }>({ queryKey: CATALOG_KEY });
  const connections = useQuery<{ connections: Connection[] }>({ queryKey: CONNECTIONS_KEY });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ConnectorCategory | "all">("all");
  const [connecting, setConnecting] = useState<ConnectorDef | null>(null);
  const [details, setDetails] = useState<ConnectorDef | null>(null);
  const [secretReveal, setSecretReveal] = useState<{ url: string; secret: string } | null>(null);

  // Result of a SMART sign-in round trip.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const error = params.get("error");
    if (connected) toast({ title: "Connected", description: "Sign-in finished and the connection is active." });
    if (error) toast({ title: "Connection not completed", description: error, variant: "destructive" });
    if (connected || error) {
      queryClient.invalidateQueries({ queryKey: CONNECTIONS_KEY });
      setLocation(location, { replace: true });
    }
    // Only on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byId = useMemo(() => new Map((catalog.data?.connectors ?? []).map((c) => [c.id, c])), [catalog.data]);
  const categories = useMemo(() => {
    const seen = new Set<ConnectorCategory>();
    (catalog.data?.connectors ?? []).forEach((c) => seen.add(c.category));
    return Array.from(seen);
  }, [catalog.data]);

  const visible = (catalog.data?.connectors ?? []).filter((c) => {
    if (category !== "all" && c.category !== category) return false;
    const q = query.trim().toLowerCase();
    return !q || `${c.name} ${c.vendor} ${c.summary}`.toLowerCase().includes(q);
  });
  const connectedIds = new Set((connections.data?.connections ?? []).filter((c) => c.status === "connected").map((c) => c.connectorId));

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 md:p-6" data-testid="page-connections">
      <header className="space-y-2">
        <h1 className="flex items-center gap-2 text-xl font-bold" data-testid="text-connections-title">
          <Plug className="h-5 w-5 text-primary" />
          Connections
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Connect the clinical systems your organization already uses, with credentials your organization issues. Ari uses them read-only while it answers.
          Data from EHR and FHIR connections is de-identified before Ari sees it: names, record numbers, birth dates and contact details are removed.
        </p>
        <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"><KeyRound className="h-3.5 w-3.5" />Credentials encrypted at rest</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"><ShieldCheck className="h-3.5 w-3.5" />Identifiers removed before the model</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"><Activity className="h-3.5 w-3.5" />Every call logged, without clinical content</span>
        </div>
      </header>

      <section className="space-y-3" aria-labelledby="your-connections">
        <h2 id="your-connections" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Your connections
        </h2>
        {connections.isLoading ? (
          <Skeleton className="h-24" />
        ) : connections.error ? (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Connections could not be loaded. Sign in again and retry.</CardContent></Card>
        ) : (connections.data?.connections ?? []).length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-muted-foreground" data-testid="text-no-connections">
              Nothing connected yet. Pick an application below. To try the flow without hospital credentials, connect <b>Any FHIR R4 server</b> to the public SMART sandbox.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {connections.data!.connections.map((conn) => (
              <ConnectionCard
                key={conn.id}
                conn={conn}
                connector={byId.get(conn.connectorId)}
                onSecret={(url, secret) => setSecretReveal({ url, secret })}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="available-apps">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="available-apps" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Supported applications
            </h2>
            <p className="text-sm text-muted-foreground">
              {catalog.data ? `${catalog.data.connectors.length} applications and standards.` : " "} Each shows how it connects and what your organization needs first.
            </p>
          </div>
          <div className="relative md:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search applications" className="pl-8" data-testid="input-connector-search" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categories">
          {(["all", ...categories] as const).map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={category === cat ? "default" : "outline"}
              onClick={() => setCategory(cat)}
              role="tab"
              aria-selected={category === cat}
              data-testid={`button-category-${cat}`}
            >
              {cat === "all" ? "All" : CATEGORY_LABELS[cat]}
            </Button>
          ))}
        </div>

        {catalog.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40" />)}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((c) => (
              <Card key={c.id} className="flex flex-col" data-testid={`card-connector-${c.id}`}>
                <CardContent className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex h-16 items-center justify-center rounded-lg bg-muted/40 px-4">
                    <LogoTile connector={c} variant="wordmark" size={30} />
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold">{c.name}</p>
                        {connectedIds.has(c.id) && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Connected" />}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{c.vendor}</p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{c.summary}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {interfaceChips(c).map((chip) => (
                      <Badge key={chip} variant="secondary" className="font-normal">{chip}</Badge>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{ACCESS_LABELS[c.access]}</p>
                  <div className="mt-auto flex gap-2 pt-1">
                    {c.methods.length > 0 ? (
                      <Button size="sm" onClick={() => setConnecting(c)} data-testid={`button-connect-${c.id}`}>Connect</Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => setDetails(c)} data-testid={`button-via-ehr-${c.id}`}>Via your EHR</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setDetails(c)} data-testid={`button-details-${c.id}`}>Details</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Product names and logos are trademarks of their respective owners. Listing an application describes how ARIbots connects to it and does not imply endorsement by its vendor.
        </p>
      </section>

      {connecting && (
        <ConnectDialog
          connector={connecting}
          callbackUrl={catalog.data?.callbackUrl ?? ""}
          onClose={() => setConnecting(null)}
          onSecret={(url, secret) => setSecretReveal({ url, secret })}
        />
      )}
      {details && <DetailsDialog connector={details} onClose={() => setDetails(null)} onConnect={() => { setConnecting(details); setDetails(null); }} />}
      {secretReveal && (
        <Dialog open onOpenChange={(open) => !open && setSecretReveal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Webhook className="h-4 w-4" />Webhook endpoint</DialogTitle>
              <DialogDescription>
                Register this URL with the vendor to send events. Requests must carry the secret, either as an <code>x-webhook-token</code> header, a <code>?token=</code> query value,
                or an HMAC-SHA256 signature of the body in <code>x-aribots-signature: sha256=…</code>. The secret is shown only now.
              </DialogDescription>
            </DialogHeader>
            <CopyRow label="URL" value={secretReveal.url} />
            <CopyRow label="Secret" value={secretReveal.secret} testId="text-webhook-secret" />
            <DialogFooter><Button onClick={() => setSecretReveal(null)}>Done</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function CopyRow({ label, value, testId }: { label: string; value: string; testId?: string }) {
  const { toast } = useToast();
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs" data-testid={testId} />
        <Button type="button" size="icon" variant="outline" onClick={() => copy(value, toast, label)} aria-label={`Copy ${label}`}>
          <Copy className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ConnectionCard({ conn, connector, onSecret }: { conn: Connection; connector?: ConnectorDef; onSecret: (url: string, secret: string) => void }) {
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: CONNECTIONS_KEY });

  const test = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/connectors/connections/${conn.id}/test`)).json(),
    onSuccess: (r: { warning: string | null }) => { toast({ title: "Connection works", description: r.warning ?? undefined }); invalidate(); },
    onError: (e) => { toast({ title: "Check failed", description: errorMessage(e), variant: "destructive" }); invalidate(); },
  });
  const toggle = useMutation({
    mutationFn: async (ariEnabled: boolean) => apiRequest("PATCH", `/api/connectors/connections/${conn.id}`, { ariEnabled }),
    onSuccess: invalidate,
  });
  const reauth = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/connectors/connections/${conn.id}/authorize`)).json(),
    onSuccess: (r: { authorizeUrl: string }) => { window.location.href = r.authorizeUrl; },
    onError: (e) => toast({ title: "Could not start sign-in", description: errorMessage(e), variant: "destructive" }),
  });
  const rotate = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/connectors/connections/${conn.id}/webhook-secret`)).json(),
    onSuccess: (r: { webhookUrl: string; webhookSecret: string }) => onSecret(r.webhookUrl, r.webhookSecret),
  });
  const remove = useMutation({
    mutationFn: async () => apiRequest("DELETE", `/api/connectors/connections/${conn.id}`),
    onSuccess: () => { toast({ title: "Disconnected", description: "Stored credentials were deleted." }); invalidate(); },
  });

  const server = conn.config.server as { software?: string; fhirVersion?: string } | undefined;
  const tools = conn.config.tools as string[] | undefined;
  return (
    <Card className="min-w-0" data-testid={`card-connection-${conn.id}`}>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <LogoTile connector={connector ?? { name: conn.label, monogram: conn.label.slice(0, 2) }} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{conn.label}</p>
            <p className="truncate text-xs text-muted-foreground">
              {connector?.name ?? conn.connectorId} · {METHOD_LABELS[conn.method]}
            </p>
          </div>
          <Badge variant="outline" className={STATUS_STYLE[conn.status]} data-testid={`status-connection-${conn.id}`}>{STATUS_LABEL[conn.status]}</Badge>
        </div>
        <div className="space-y-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {server?.software && <p>Server: {server.software}{server.fhirVersion ? ` · FHIR ${server.fhirVersion}` : ""}</p>}
          {tools && <p>{tools.length} tools{tools.length ? `: ${tools.slice(0, 4).join(", ")}${tools.length > 4 ? "…" : ""}` : ""}</p>}
          {conn.lastCheckedAt && <p>Last checked {new Date(conn.lastCheckedAt).toLocaleString()}</p>}
          {conn.lastError && <p className={conn.status === "connected" ? "" : "text-red-600 dark:text-red-400"}>{conn.lastError}</p>}
        </div>
        <div className="flex items-center justify-between rounded-md border px-3 py-2">
          <Label htmlFor={`ari-${conn.id}`} className="text-sm">Let Ari use this connection</Label>
          <Switch
            id={`ari-${conn.id}`}
            checked={conn.ariEnabled}
            onCheckedChange={(v) => toggle.mutate(v)}
            data-testid={`switch-ari-${conn.id}`}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {conn.method === "smart_launch" && conn.status !== "connected" ? (
            <Button size="sm" onClick={() => reauth.mutate()} disabled={reauth.isPending} data-testid={`button-signin-${conn.id}`}>
              {reauth.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}Sign in
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => test.mutate()} disabled={test.isPending} data-testid={`button-test-${conn.id}`}>
              {test.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}Test
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setShowEvents(true)} data-testid={`button-activity-${conn.id}`}>
            <Activity className="mr-1 h-4 w-4" />Activity
          </Button>
          <Button size="sm" variant="outline" onClick={() => rotate.mutate()} disabled={rotate.isPending} data-testid={`button-webhook-${conn.id}`}>
            <Webhook className="mr-1 h-4 w-4" />Webhook
          </Button>
          <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700" onClick={() => setConfirmDelete(true)} data-testid={`button-disconnect-${conn.id}`}>
            <Trash2 className="mr-1 h-4 w-4" />Disconnect
          </Button>
        </div>
      </CardContent>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect {conn.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              Stored credentials and tokens are deleted and Ari stops using this system. Access you granted in the vendor's own console stays until you revoke it there.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => remove.mutate()} data-testid={`button-confirm-disconnect-${conn.id}`}>Disconnect</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {showEvents && <EventsDialog conn={conn} onClose={() => setShowEvents(false)} />}
    </Card>
  );
}

const EVENT_LABELS: Record<string, string> = {
  connect_started: "Sign-in started",
  connected: "Connected",
  test: "Connection test",
  token_refreshed: "Token refreshed",
  webhook: "Webhook received",
  webhook_secret_rotated: "Webhook secret rotated",
  gateway_search: "Ari searched records",
  gateway_read: "Ari read a record",
  updated: "Settings changed",
};

function EventsDialog({ conn, onClose }: { conn: Connection; onClose: () => void }) {
  const events = useQuery<{ events: ConnectorEvent[] }>({ queryKey: [`/api/connectors/connections/${conn.id}/events`] });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Activity · {conn.label}</DialogTitle>
          <DialogDescription>The latest 25 events. Clinical content is never recorded, only what happened and when.</DialogDescription>
        </DialogHeader>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {events.isLoading && <Skeleton className="h-16" />}
          {(events.data?.events ?? []).map((e) => (
            <div key={e.id} className="flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm">
              <div>
                <p className="font-medium">{EVENT_LABELS[e.kind] ?? e.kind}{e.ok ? "" : " (failed)"}</p>
                {e.detail && (
                  <p className="text-xs text-muted-foreground">
                    {["eventType", "resourceType", "status", "method", "code"].filter((k) => e.detail?.[k] !== undefined).map((k) => `${k}: ${String(e.detail![k])}`).join(" · ")}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleString()}</span>
            </div>
          ))}
          {events.data && events.data.events.length === 0 && <p className="text-sm text-muted-foreground">No activity yet.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DetailsDialog({ connector, onClose, onConnect }: { connector: ConnectorDef; onClose: () => void; onConnect: () => void }) {
  const rows: [string, string | undefined][] = [
    ["FHIR", connector.interfaces.fhir],
    ["API", connector.interfaces.api],
    ["Events", connector.interfaces.webhooks],
    ["MCP", connector.interfaces.mcp ?? "None published"],
    ["HL7v2", connector.interfaces.hl7v2 ? "Yes, through interface engines" : undefined],
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <LogoTile connector={connector} size={40} />
            <div>
              <DialogTitle>{connector.name}</DialogTitle>
              <DialogDescription>{connector.vendor}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{connector.summary}</p>
        <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2 text-sm">
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>
          ))}
          <dt className="text-muted-foreground">Access</dt>
          <dd>{ACCESS_LABELS[connector.access]}. {connector.accessNote}</dd>
        </dl>
        <div className="flex flex-wrap gap-3 text-sm">
          {connector.developerPortal && (
            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={connector.developerPortal} target="_blank" rel="noreferrer">Developer portal<ExternalLink className="h-3.5 w-3.5" /></a>
          )}
          {connector.sources.slice(0, 3).map((s, i) => (
            <a key={s} className="inline-flex items-center gap-1 text-muted-foreground hover:underline" href={s} target="_blank" rel="noreferrer">Source {i + 1}<ExternalLink className="h-3.5 w-3.5" /></a>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{connector.name} and its logo are trademarks of {connector.trademarkOwner}. No endorsement is implied.</p>
        <DialogFooter>
          {connector.methods.length > 0 ? <Button onClick={onConnect}>Connect</Button> : <Button variant="secondary" onClick={onClose}>Close</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConnectDialog({
  connector,
  callbackUrl,
  onClose,
  onSecret,
}: {
  connector: ConnectorDef;
  callbackUrl: string;
  onClose: () => void;
  onSecret: (url: string, secret: string) => void;
}) {
  const { toast } = useToast();
  const [methodKind, setMethodKind] = useState<MethodKind>(connector.methods[0].kind);
  const method: ConnectMethod = connector.methods.find((m) => m.kind === methodKind) ?? connector.methods[0];
  const [values, setValues] = useState<Record<string, string>>({});
  const [label, setLabel] = useState(connector.name);
  const [ariEnabled, setAriEnabled] = useState(true);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: async () => {
      const fieldValues: Record<string, string> = {};
      for (const f of method.fields) {
        const v = values[`${method.kind}:${f.key}`] ?? f.default ?? "";
        if (v) fieldValues[f.key] = v;
      }
      const res = await apiRequest("POST", "/api/connectors/connections", { connectorId: connector.id, method: method.kind, label, values: fieldValues, ariEnabled, consent });
      return res.json() as Promise<{ connection: Connection; authorizeUrl: string | null; webhookSecret?: string }>;
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: CONNECTIONS_KEY });
      if (r.authorizeUrl) {
        window.location.href = r.authorizeUrl;
        return;
      }
      toast({ title: `${connector.name} connected`, description: r.connection.lastError ?? "Credentials verified." });
      onClose();
      if (r.webhookSecret && connector.interfaces.webhooks) onSecret(r.connection.webhookUrl, r.webhookSecret);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !submit.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <LogoTile connector={connector} size={40} />
            <div>
              <DialogTitle>Connect {connector.name}</DialogTitle>
              <DialogDescription>{connector.accessNote}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            submit.mutate();
          }}
        >
          {connector.methods.length > 1 && (
            <div className="space-y-2" role="radiogroup" aria-label="Connection method">
              <Label>Method</Label>
              <div className="grid gap-2">
                {connector.methods.map((m) => (
                  <button
                    type="button"
                    key={m.kind}
                    role="radio"
                    aria-checked={m.kind === methodKind}
                    onClick={() => setMethodKind(m.kind)}
                    className={`rounded-md border p-3 text-left text-sm transition-colors ${m.kind === methodKind ? "border-primary bg-primary/5" : "hover:bg-accent"}`}
                    data-testid={`button-method-${m.kind}`}
                  >
                    <p className="font-medium">{m.label}</p>
                    <p className="text-xs text-muted-foreground">{m.summary}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
          {connector.methods.length === 1 && <p className="text-sm text-muted-foreground">{method.summary}</p>}

          {method.kind === "smart_launch" && callbackUrl && (
            <div className="rounded-md border bg-muted/40 p-3 text-xs">
              <p className="mb-1 font-medium">Redirect URI to register with {connector.name}</p>
              <CopyRow label="Redirect URI" value={callbackUrl} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="conn-label">Name</Label>
            <Input id="conn-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} data-testid="input-connection-label" />
          </div>
          {method.fields.map((f) => {
            const id = `${method.kind}:${f.key}`;
            const value = values[id] ?? f.default ?? "";
            const set = (v: string) => setValues((prev) => ({ ...prev, [id]: v }));
            return (
              <div key={id} className="space-y-1.5">
                <Label htmlFor={id}>
                  {f.label}
                  {f.required ? <span className="text-red-600"> *</span> : <span className="text-muted-foreground"> (optional)</span>}
                </Label>
                {f.type === "textarea" ? (
                  <Textarea id={id} value={value} onChange={(e) => set(e.target.value)} rows={5} className="font-mono text-xs" placeholder={f.placeholder} required={f.required} data-testid={`input-field-${f.key}`} />
                ) : (
                  <Input
                    id={id}
                    type={f.type === "password" ? "password" : f.type === "url" ? "url" : "text"}
                    autoComplete={f.secret ? "new-password" : "off"}
                    value={value}
                    onChange={(e) => set(e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                    data-testid={`input-field-${f.key}`}
                  />
                )}
                {f.help && <p className="text-xs text-muted-foreground">{f.help}{f.secret ? " Stored encrypted." : ""}</p>}
              </div>
            );
          })}
          <div className="flex items-center justify-between rounded-md border px-3 py-2">
            <Label htmlFor="conn-ari" className="text-sm">Let Ari use this connection</Label>
            <Switch id="conn-ari" checked={ariEnabled} onCheckedChange={setAriEnabled} />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" data-testid="checkbox-consent" />
            <span>
              I am authorized by my organization to connect this system, and I allow ARIbots to use these credentials for read-only access on my behalf.
            </span>
          </label>
          {error && <p className="rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300" data-testid="text-connect-error">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={submit.isPending}>Cancel</Button>
            <Button type="submit" disabled={!consent || submit.isPending} data-testid="button-submit-connection">
              {submit.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              {method.kind === "smart_launch" ? "Continue to sign-in" : "Connect"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
