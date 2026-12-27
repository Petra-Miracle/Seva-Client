"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Input, Label, Spinner, TextField, toast } from "@heroui/react";
import { BellRing, CheckCircle2, Clock3, MapPin, Plus, RadioTower, Search, ThumbsUp, TicketCheck, TriangleAlert, Users } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage } from "@/lib/api";
import { numberFormat, timeAgo } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import { FadeIn, Stagger, StaggerItem } from "@/components/ui/motion";
import { EmptyState, ErrorBanner, SkeletonRows } from "@/components/ui/States";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useChannelEvents } from "@/lib/realtime";

type Area = { village: string; district: string | null; city: string | null; activeCustomers: number };

type Incident = {
  id: string;
  title: string;
  description: string | null;
  villages: string[];
  status: "ACTIVE" | "RESOLVED";
  startedAt: string;
  estimatedRestoreAt: string | null;
  resolvedAt: string | null;
  affected: number;
  notified: number;
  reportedBeforeNotice: number;
  followUpSent: number;
  followUpOk: number;
  followUpDown: number;
  tickets: number;
  openTickets: number;
};

const when = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fmt = (iso: string | null) => (iso ? when.format(new Date(iso)) : "—");

/** Value for <input type="datetime-local"> in the browser's own time zone. */
function localInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// startedAt stays empty ("sekarang") so nothing reads the clock while the page is prerendered (Cache Components);
// the backend uses the current time when it is omitted.
const emptyForm = () => ({ title: "", description: "", villages: [] as string[], startedAt: "", estimatedRestoreAt: "" });

export default function OutagesPage() {
  const { partnerId } = usePartner();
  return <Outages key={partnerId} partnerId={partnerId} />;
}

function Outages({ partnerId }: { partnerId: string }) {
  const [areas, setAreas] = useState<Area[] | null>(null);
  const [incidents, setIncidents] = useState<Incident[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [areaQuery, setAreaQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ incident: Incident; action: "notify" | "resolve" } | null>(null);

  const load = useCallback(() => {
    if (!partnerId) return;
    const q = `partnerId=${encodeURIComponent(partnerId)}`;
    Promise.all([api<Area[]>(`/api/outages/areas?${q}`), api<Incident[]>(`/api/outages?${q}`)])
      .then(([a, i]) => {
        setAreas(a);
        setIncidents(i);
        setError(null);
      })
      .catch((cause) => setError(errorMessage(cause, "Data gangguan gagal dimuat.")));
  }, [partnerId]);

  useEffect(load, [load]);
  useInterval(load, 10000);
  // Realtime progress while notices go out, and follow-up answers as customers press them.
  useChannelEvents(partnerId ? `partner-${partnerId}-outages` : null, ["outage:created", "outage:progress", "outage:resolved"], load);

  const affected = useMemo(
    () => (areas ?? []).filter((a) => form.villages.includes(a.village)).reduce((sum, a) => sum + a.activeCustomers, 0),
    [areas, form.villages],
  );
  const shownAreas = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    return (areas ?? []).filter((a) => !q || `${a.village} ${a.district ?? ""} ${a.city ?? ""}`.toLowerCase().includes(q));
  }, [areas, areaQuery]);

  const toggle = (village: string) =>
    setForm((f) => ({ ...f, villages: f.villages.includes(village) ? f.villages.filter((v) => v !== village) : [...f.villages, village] }));

  const canSave = form.title.trim().length >= 3 && form.villages.length > 0;

  const create = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await api("/api/outages", {
        method: "POST",
        body: JSON.stringify({
          partnerId,
          title: form.title.trim(),
          description: form.description.trim() || null,
          villages: form.villages,
          ...(form.startedAt ? { startedAt: new Date(form.startedAt).toISOString() } : {}),
          estimatedRestoreAt: form.estimatedRestoreAt ? new Date(form.estimatedRestoreAt).toISOString() : null,
        }),
      });
      toast.success("Insiden dibuat", { description: "Lanjutkan dengan memberi tahu pelanggan terdampak." });
      setForm(emptyForm());
      load();
    } catch (cause) {
      toast.danger("Insiden gagal dibuat", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setSaving(false);
    }
  };

  const act = async (incident: Incident, action: "notify" | "resolve") => {
    setBusy(`${incident.id}:${action}`);
    try {
      if (action === "notify") {
        const r = await api<{ sent: number; total: number; reportedBefore: number }>(`/api/outages/${incident.id}/notify`, { method: "POST" });
        toast.success(`${r.sent} pelanggan diberi tahu`, {
          description: r.reportedBefore ? `${r.reportedBefore} di antaranya sudah sempat melapor sebelumnya.` : "Pesan terkirim ke percakapan mereka.",
        });
      } else {
        const r = await api<{ followUps: number; ticketsResolved: number }>(`/api/outages/${incident.id}/resolve`, { method: "POST" });
        toast.success("Insiden ditandai pulih", { description: `Follow-up dikirim ke ${r.followUps} pelanggan, ${r.ticketsResolved} tiket terkait diselesaikan.` });
      }
      load();
    } catch (cause) {
      toast.danger(action === "notify" ? "Pemberitahuan gagal dikirim" : "Insiden gagal ditandai pulih", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  };

  const active = incidents?.filter((i) => i.status === "ACTIVE") ?? [];
  const resolved = incidents?.filter((i) => i.status === "RESOLVED") ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Proaktif"
        title="Gangguan area"
        description="Catat gangguan jaringan per kelurahan, beri tahu pelanggan terdampak sebelum mereka melapor, lalu tanyakan kembali setelah pulih. Semua pesan memakai template, tanpa kuota AI."
      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        {/* Create incident */}
        <FadeIn>
          <Card className="border border-border p-0 shadow-soft">
            <div className="flex items-center gap-3 border-b border-border px-5 py-4">
              <span className="grid size-9 place-items-center rounded-xl bg-accent text-white"><Plus className="size-4" /></span>
              <div>
                <h2 className="font-heading text-base font-medium">Insiden baru</h2>
                <p className="text-xs text-text-secondary">Pilih kelurahan terdampak dan perkiraan waktu pulih.</p>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <TextField value={form.title} onChange={(title) => setForm((f) => ({ ...f, title }))}>
                <Label>Judul</Label>
                <Input placeholder="Mis. Kabel fiber putus di jalur utama" />
              </TextField>
              <TextField value={form.description} onChange={(description) => setForm((f) => ({ ...f, description }))}>
                <Label>Catatan internal (opsional)</Label>
                <Input placeholder="Tidak dikirim ke pelanggan" />
              </TextField>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="outage-start" className="text-sm font-medium">Mulai sejak</label>
                    <button type="button" className="rounded text-xs font-medium text-accent-strong transition-colors hover:text-accent" onClick={() => setForm((f) => ({ ...f, startedAt: localInput(new Date()) }))}>
                      Isi jam sekarang
                    </button>
                  </div>
                  <Input id="outage-start" type="datetime-local" value={form.startedAt} onChange={(e) => setForm((f) => ({ ...f, startedAt: e.target.value }))} />
                  <p className="text-xs text-text-secondary">Kosongkan untuk memakai waktu sekarang</p>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="outage-restore" className="text-sm font-medium">Estimasi pulih (opsional)</label>
                  <Input id="outage-restore" type="datetime-local" value={form.estimatedRestoreAt} onChange={(e) => setForm((f) => ({ ...f, estimatedRestoreAt: e.target.value }))} />
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-medium">Kelurahan terdampak</legend>
                {(areas?.length ?? 0) > 8 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-text-secondary" />
                    <Input aria-label="Cari kelurahan" value={areaQuery} onChange={(e) => setAreaQuery(e.target.value)} placeholder="Cari kelurahan…" className="w-full pl-9" />
                  </div>
                )}
                {!areas && <SkeletonRows rows={3} />}
                {areas && areas.length === 0 && <p className="text-sm text-text-secondary">Belum ada data area untuk mitra ini.</p>}
                {areas && areas.length > 0 && (
                  <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto pr-1">
                    {shownAreas.map((a) => {
                      const on = form.villages.includes(a.village);
                      return (
                        <button
                          key={a.village}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggle(a.village)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ring-1 ring-inset outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                            on ? "bg-accent text-white ring-accent" : "bg-surface text-text-primary ring-border hover:bg-surface-tertiary"
                          }`}
                        >
                          {on ? <CheckCircle2 className="size-3.5" /> : <MapPin className="size-3.5 text-text-secondary" />}
                          {a.village}
                          <span className={on ? "text-white/75" : "text-text-secondary"}>· {a.activeCustomers}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </fieldset>

              <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-surface-secondary p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 text-sm" aria-live="polite">
                  <Users className="size-4 text-text-secondary" />
                  <span>
                    <strong className="font-heading text-lg">{numberFormat.format(affected)}</strong> pelanggan aktif terdampak
                  </span>
                </p>
                <Button variant="primary" isDisabled={!canSave || saving} onPress={create}>
                  {saving ? <Spinner size="sm" color="current" /> : <RadioTower className="size-4" />}
                  Buat insiden
                </Button>
              </div>
            </div>
          </Card>
        </FadeIn>

        {/* Incidents */}
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 font-heading text-base font-medium">
            Insiden aktif <Pill tone={active.length ? "danger" : "neutral"} size="xs">{active.length}</Pill>
          </h2>
          {!incidents && !error && <SkeletonRows rows={3} />}
          {incidents && active.length === 0 && (
            <Card className="border border-border p-0 shadow-soft">
              <EmptyState icon={<RadioTower className="size-6" />} title="Tidak ada gangguan aktif" description="Buat insiden saat ada gangguan jaringan di suatu area." />
            </Card>
          )}
          <Stagger className="space-y-4">
            {active.map((i) => (
              <StaggerItem key={i.id}>
                <IncidentCard incident={i} busy={busy} onAct={(incident, action) => setConfirm({ incident, action })} />
              </StaggerItem>
            ))}
          </Stagger>

          {resolved.length > 0 && (
            <>
              <h2 className="pt-2 font-heading text-base font-medium">Riwayat</h2>
              <div className="space-y-3">
                {resolved.map((i) => (
                  <IncidentCard key={i.id} incident={i} busy={busy} onAct={(incident, action) => setConfirm({ incident, action })} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!confirm}
        busy={!!busy}
        title={confirm?.action === "notify" ? "Kirim pemberitahuan gangguan?" : "Tandai insiden sudah pulih?"}
        description={
          confirm?.action === "notify" ? (
            <>
              Pesan pemberitahuan akan dikirim ke <strong className="text-text-primary">{Math.max(0, confirm.incident.affected - confirm.incident.notified)} pelanggan aktif</strong> di{" "}
              {confirm.incident.villages.join(", ")}. Pesan yang sudah terkirim tidak bisa ditarik.
            </>
          ) : confirm ? (
            <>
              Status menjadi pulih, tiket terkait ditutup, dan pertanyaan &quot;Internetnya sudah lancar?&quot; dikirim ke{" "}
              <strong className="text-text-primary">{confirm.incident.notified} pelanggan yang diberi tahu</strong> serta pelanggan yang melapor.
            </>
          ) : null
        }
        confirmLabel={confirm?.action === "notify" ? "Kirim pemberitahuan" : "Tandai pulih"}
        onConfirm={() => confirm && act(confirm.incident, confirm.action)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

function Stat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary/80 px-3 py-2.5" title={hint}>
      <p className="flex items-center gap-1.5 text-xs text-text-secondary">{icon}{label}</p>
      <p className="mt-0.5 font-heading text-lg font-medium leading-tight tabular-nums">{value}</p>
    </div>
  );
}

function IncidentCard({ incident: i, busy, onAct }: { incident: Incident; busy: string | null; onAct: (i: Incident, a: "notify" | "resolve") => void }) {
  const isActive = i.status === "ACTIVE";
  const pending = Math.max(0, i.affected - i.notified);
  return (
    <Card className={`border p-0 shadow-soft ${isActive ? "border-danger-fg/20" : "border-border"}`}>
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={isActive ? "danger" : "success"} size="xs" dot pulse={isActive}>{isActive ? "Aktif" : "Pulih"}</Pill>
              <h3 className="font-heading text-base font-medium">{i.title}</h3>
            </div>
            <p className="mt-1 text-xs text-text-secondary">
              {i.villages.join(", ")} · sejak {fmt(i.startedAt)}
              {isActive ? ` · estimasi pulih ${i.estimatedRestoreAt ? fmt(i.estimatedRestoreAt) : "belum ada"}` : ` · pulih ${timeAgo(i.resolvedAt)}`}
            </p>
            {i.description && <p className="mt-1 text-xs text-text-secondary">{i.description}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat icon={<Users className="size-3.5" />} label="Terdampak" value={i.affected} hint="Pelanggan aktif di kelurahan terdampak saat ini" />
          <Stat icon={<BellRing className="size-3.5" />} label="Diberi tahu" value={i.notified} />
          <Stat icon={<Clock3 className="size-3.5" />} label="Lapor duluan" value={i.reportedBeforeNotice} hint="Sudah melapor sebelum pemberitahuan sampai" />
          <Stat icon={<TicketCheck className="size-3.5" />} label="Tiket terkait" value={i.openTickets ? `${i.tickets} (${i.openTickets} terbuka)` : i.tickets} />
        </div>

        {!isActive && i.followUpSent > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            <Pill tone="success" size="xs"><ThumbsUp className="size-3" /> Sudah lancar: {i.followUpOk}</Pill>
            <Pill tone="danger" size="xs"><TriangleAlert className="size-3" /> Masih bermasalah: {i.followUpDown}</Pill>
            <Pill tone="neutral" size="xs">Belum menjawab: {i.followUpSent - i.followUpOk - i.followUpDown}</Pill>
          </div>
        )}

        {isActive && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" isDisabled={pending === 0 || !!busy} onPress={() => onAct(i, "notify")}>
              {busy === `${i.id}:notify` ? <Spinner size="sm" color="current" /> : <BellRing className="size-4" />}
              {pending === 0 ? "Semua sudah diberi tahu" : `Beri tahu pelanggan terdampak (${pending})`}
            </Button>
            <Button size="sm" variant="secondary" isDisabled={!!busy} onPress={() => onAct(i, "resolve")}>
              {busy === `${i.id}:resolve` ? <Spinner size="sm" color="current" /> : <CheckCircle2 className="size-4" />}
              Tandai sudah pulih
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
