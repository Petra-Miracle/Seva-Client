"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Input, Label, Spinner, TextField, toast } from "@heroui/react";
import { BellRing, CheckCircle2, Clock3, MapPin, Plus, RadioTower, ThumbsUp, TicketCheck, TriangleAlert, Users } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage } from "@/lib/api";
import { numberFormat, timeAgo } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import SearchField from "@/components/ui/SearchField";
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

function localInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Proaktif"
        title="Gangguan area"
        description="Catat gangguan per kelurahan, beri tahu pelanggan terdampak sebelum mereka melapor, lalu follow-up setelah pulih. Pesan memakai template tanpa kuota AI."
      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Active incidents first so operators see live disruptions immediately on mobile and desktop */}
      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.95fr]">
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 font-heading text-[15px] font-semibold text-text-primary">
            Insiden aktif
            <Pill tone={active.length ? "danger" : "neutral"} size="xs">
              <span className="tabular-nums">{active.length}</span>
            </Pill>
          </h2>
          {!incidents && !error && (
            <Card className="rounded-[14px] border border-border bg-surface p-5 shadow-soft">
              <SkeletonRows rows={3} />
            </Card>
          )}
          {incidents && active.length === 0 && (
            <Card className="rounded-[14px] border border-border bg-surface p-0 shadow-soft">
              <EmptyState icon={<RadioTower className="size-5" />} title="Tidak ada gangguan aktif" description="Buat insiden baru saat ada gangguan jaringan di suatu area." />
            </Card>
          )}
          <Stagger className="space-y-3.5">
            {active.map((i) => (
              <StaggerItem key={i.id}>
                <IncidentCard incident={i} busy={busy} onAct={(incident, action) => setConfirm({ incident, action })} />
              </StaggerItem>
            ))}
          </Stagger>

          {resolved.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="font-heading text-[15px] font-semibold text-text-primary">Riwayat selesai</h2>
              <div className="space-y-3">
                {resolved.map((i) => (
                  <IncidentCard key={i.id} incident={i} busy={busy} onAct={(incident, action) => setConfirm({ incident, action })} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Create incident sidebar card */}
        <FadeIn className="xl:sticky xl:top-6 xl:self-start">
          <Card className="rounded-[14px] border border-border bg-surface p-0 shadow-soft">
            <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-white">
                <Plus className="size-4" />
              </span>
              <div>
                <h2 className="font-heading text-[15px] font-semibold text-text-primary">Catat insiden baru</h2>
                <p className="text-xs text-text-secondary">Pilih kelurahan terdampak dan estimasi pulih.</p>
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
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="outage-start" className="text-sm font-medium text-text-primary">Mulai sejak</label>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, startedAt: localInput(new Date()) }))}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      Isi sekarang
                    </button>
                  </div>
                  <Input
                    id="outage-start"
                    type="datetime-local"
                    value={form.startedAt}
                    onChange={(e) => setForm((f) => ({ ...f, startedAt: e.target.value }))}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="outage-restore" className="text-sm font-medium text-text-primary">Estimasi pulih (opsional)</label>
                  <Input
                    id="outage-restore"
                    type="datetime-local"
                    value={form.estimatedRestoreAt}
                    onChange={(e) => setForm((f) => ({ ...f, estimatedRestoreAt: e.target.value }))}
                    className="w-full"
                  />
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-text-primary">Kelurahan terdampak</legend>
                {(areas?.length ?? 0) > 8 && (
                  <SearchField
                    ariaLabel="Cari kelurahan"
                    value={areaQuery}
                    onChange={setAreaQuery}
                    placeholder="Cari kelurahan…"
                  />
                )}
                {!areas && <SkeletonRows rows={3} />}
                {areas && areas.length === 0 && <p className="text-sm text-text-secondary">Belum ada data area untuk mitra ini.</p>}
                {areas && areas.length > 0 && (
                  <div className="flex max-h-52 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {shownAreas.map((a) => {
                      const on = form.villages.includes(a.village);
                      return (
                        <button
                          key={a.village}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggle(a.village)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                            on ? "bg-accent text-white ring-accent" : "bg-surface-secondary text-text-primary ring-border hover:bg-accent-soft"
                          }`}
                        >
                          {on ? <CheckCircle2 className="size-3.5" /> : <MapPin className="size-3 text-text-secondary" />}
                          {a.village}
                          <span className={`tabular-nums ${on ? "text-white/80" : "text-text-secondary"}`}>· {a.activeCustomers}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </fieldset>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas/80 p-3.5">
                <p className="flex items-center gap-2 text-xs text-text-secondary" aria-live="polite">
                  <Users className="size-4 shrink-0" />
                  <span>
                    <strong className="font-heading text-base font-semibold tabular-nums text-text-primary">{numberFormat.format(affected)}</strong> pelanggan terdampak
                  </span>
                </p>
                <Button size="sm" variant="primary" isDisabled={!canSave || saving} onPress={create}>
                  {saving ? <Spinner size="sm" color="current" /> : <RadioTower className="size-3.5" />}
                  Buat insiden
                </Button>
              </div>
            </div>
          </Card>
        </FadeIn>
      </div>

      <ConfirmDialog
        open={!!confirm}
        busy={!!busy}
        title={confirm?.action === "notify" ? "Kirim pemberitahuan gangguan?" : "Tandai insiden sudah pulih?"}
        description={
          confirm?.action === "notify" ? (
            <>
              Pesan pemberitahuan akan dikirim ke{" "}
              <strong className="tabular-nums text-text-primary">
                {Math.max(0, confirm.incident.affected - confirm.incident.notified)} pelanggan aktif
              </strong>{" "}
              di {confirm.incident.villages.join(", ")}. Pesan yang sudah terkirim tidak bisa ditarik.
            </>
          ) : confirm ? (
            <>
              Status menjadi pulih, tiket terkait ditutup, dan pertanyaan &quot;Internetnya sudah lancar?&quot; dikirim ke{" "}
              <strong className="tabular-nums text-text-primary">{confirm.incident.notified} pelanggan yang diberi tahu</strong>{" "}
              serta pelanggan yang melapor.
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
    <div className="rounded-xl border border-border/70 bg-canvas/60 px-3 py-2.5" title={hint}>
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-text-secondary">{icon}{label}</p>
      <p className="mt-1 font-heading text-lg font-semibold leading-none tabular-nums text-text-primary">{value}</p>
    </div>
  );
}

function IncidentCard({ incident: i, busy, onAct }: { incident: Incident; busy: string | null; onAct: (i: Incident, a: "notify" | "resolve") => void }) {
  const isActive = i.status === "ACTIVE";
  const pending = Math.max(0, i.affected - i.notified);
  const progressPct = i.affected > 0 ? Math.min(100, Math.round((i.notified / i.affected) * 100)) : 0;

  return (
    <Card className={`rounded-[14px] border bg-surface p-0 shadow-soft ${isActive ? "border-l-[3px] border-border border-l-[var(--danger)]" : "border-border"}`}>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={isActive ? "danger" : "success"} size="xs" dot pulse={isActive}>{isActive ? "Aktif" : "Pulih"}</Pill>
            <h3 className="font-heading text-[15px] font-semibold text-text-primary">{i.title}</h3>
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            {i.villages.join(", ")} · sejak {fmt(i.startedAt)}
            {isActive ? ` · estimasi pulih ${i.estimatedRestoreAt ? fmt(i.estimatedRestoreAt) : "belum ada"}` : ` · pulih ${timeAgo(i.resolvedAt)}`}
          </p>
          {i.description && <p className="mt-1 text-xs text-text-secondary">{i.description}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat icon={<Users className="size-3.5" />} label="Terdampak" value={numberFormat.format(i.affected)} hint="Pelanggan aktif di kelurahan terdampak saat ini" />
          <Stat icon={<BellRing className="size-3.5" />} label="Diberi tahu" value={numberFormat.format(i.notified)} />
          <Stat icon={<Clock3 className="size-3.5" />} label="Lapor duluan" value={numberFormat.format(i.reportedBeforeNotice)} hint="Sudah melapor sebelum pemberitahuan sampai" />
          <Stat icon={<TicketCheck className="size-3.5" />} label="Tiket terkait" value={i.openTickets ? `${i.tickets} (${i.openTickets} aktif)` : i.tickets} />
        </div>

        {isActive && i.affected > 0 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-text-secondary">
              <span>Progres pemberitahuan</span>
              <span className="font-semibold tabular-nums text-text-primary">{progressPct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        {!isActive && i.followUpSent > 0 && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            <Pill tone="success" size="xs"><ThumbsUp className="size-3" /> Sudah lancar: <span className="tabular-nums">{i.followUpOk}</span></Pill>
            <Pill tone="danger" size="xs"><TriangleAlert className="size-3" /> Masih bermasalah: <span className="tabular-nums">{i.followUpDown}</span></Pill>
            <Pill tone="neutral" size="xs">Belum menjawab: <span className="tabular-nums">{i.followUpSent - i.followUpOk - i.followUpDown}</span></Pill>
          </div>
        )}

        {isActive && (
          <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3.5">
            <Button size="sm" variant="primary" isDisabled={pending === 0 || !!busy} onPress={() => onAct(i, "notify")}>
              {busy === `${i.id}:notify` ? <Spinner size="sm" color="current" /> : <BellRing className="size-3.5" />}
              {pending === 0 ? "Semua sudah diberi tahu" : `Beri tahu terdampak (${pending})`}
            </Button>
            <Button size="sm" variant="secondary" isDisabled={!!busy} onPress={() => onAct(i, "resolve")}>
              {busy === `${i.id}:resolve` ? <Spinner size="sm" color="current" /> : <CheckCircle2 className="size-3.5" />}
              Tandai pulih
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
