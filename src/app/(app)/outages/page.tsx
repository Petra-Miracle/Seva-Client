"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Input, Label, Spinner, TextField, toast } from "@heroui/react";
import { BellRing, CalendarClock, CheckCircle2, Clock3, MapPin, Play, Plus, RadioTower, ThumbsUp, TicketCheck, TriangleAlert, Users, Wrench } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage } from "@/lib/api";
import { INCIDENT_TYPE, numberFormat, timeAgo } from "@/lib/format";
import DateTimeField from "@/components/ui/DateTimeField";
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
  status: "ACTIVE" | "SCHEDULED" | "RESOLVED";
  /** Progress 3 Fase 5: sudden outage or planned maintenance. */
  type: "UNPLANNED" | "PLANNED";
  scheduledStart: string | null;
  scheduledEnd: string | null;
  startedAt: string;
  estimatedRestoreAt: string | null;
  resolvedAt: string | null;
  affected: number;
  notified: number;
  /** Maintenance H-1 notices sent. */
  preNotified: number;
  reportedBeforeNotice: number;
  followUpSent: number;
  followUpOk: number;
  followUpDown: number;
  tickets: number;
  openTickets: number;
};

/*
 * Customers read every time in WIB ("pukul 10.00 WIB"), so the form and the cards use WIB too,
 * whatever zone the admin's device is in.
 */
const when = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });
const fmt = (iso: string | null) => (iso ? `${when.format(new Date(iso))} WIB` : "—");
const clockWib = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });

/** "YYYY-MM-DDTHH:mm" for the given moment in WIB. */
function wibInput(d: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}`;
}
/** Form value (WIB wall time) to an ISO instant. */
const fromWib = (value: string) => new Date(`${value}:00+07:00`).toISOString();

type Kind = "UNPLANNED" | "PLANNED";
const emptyForm = () => ({ kind: "UNPLANNED" as Kind, title: "", description: "", villages: [] as string[], startedAt: "", estimatedRestoreAt: "", scheduledStart: "", scheduledEnd: "" });
type Action = "notify" | "resolve" | "preNotice" | "start";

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
  const [confirm, setConfirm] = useState<{ incident: Incident; action: Action } | null>(null);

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

  const planned = form.kind === "PLANNED";
  const windowError =
    planned && form.scheduledStart && form.scheduledEnd && form.scheduledEnd <= form.scheduledStart ? "Jam selesai harus setelah jam mulai" : null;
  const canSave = form.title.trim().length >= 3 && form.villages.length > 0 && (!planned || (!!form.scheduledStart && !!form.scheduledEnd && !windowError));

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
          type: form.kind,
          ...(planned
            ? { scheduledStart: fromWib(form.scheduledStart), scheduledEnd: fromWib(form.scheduledEnd) }
            : {
                ...(form.startedAt ? { startedAt: fromWib(form.startedAt) } : {}),
                estimatedRestoreAt: form.estimatedRestoreAt ? fromWib(form.estimatedRestoreAt) : null,
              }),
        }),
      });
      toast.success(planned ? "Maintenance dijadwalkan" : "Insiden dibuat", {
        description: planned ? "Kirim kabar H-1 ke pelanggan di area itu." : "Lanjutkan dengan memberi tahu pelanggan terdampak.",
      });
      setForm(emptyForm());
      load();
    } catch (cause) {
      toast.danger("Insiden gagal dibuat", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setSaving(false);
    }
  };

  const act = async (incident: Incident, action: Action) => {
    setBusy(`${incident.id}:${action}`);
    try {
      if (action === "preNotice" || action === "start") {
        const r = await api<{ sent: number; total: number }>(`/api/outages/${incident.id}/${action === "preNotice" ? "pre-notice" : "start"}`, { method: "POST" });
        toast.success(action === "preNotice" ? `Kabar H-1 terkirim ke ${r.sent} pelanggan` : "Maintenance dimulai", {
          description: action === "preNotice" ? "Pesan masuk ke percakapan mereka." : `Kabar "sedang berjalan" terkirim ke ${r.sent} pelanggan.`,
        });
      } else if (action === "notify") {
        const r = await api<{ sent: number; total: number; reportedBefore: number }>(`/api/outages/${incident.id}/notify`, { method: "POST" });
        toast.success(`${r.sent} pelanggan diberi tahu`, {
          description: r.reportedBefore ? `${r.reportedBefore} di antaranya sudah sempat melapor sebelumnya.` : "Pesan terkirim ke percakapan mereka.",
        });
      } else {
        const r = await api<{ followUps: number; ticketsResolved: number }>(`/api/outages/${incident.id}/resolve`, { method: "POST" });
        toast.success(incident.type === "PLANNED" ? "Maintenance selesai" : "Insiden ditandai pulih", { description: `Follow-up dikirim ke ${r.followUps} pelanggan, ${r.ticketsResolved} tiket terkait diselesaikan.` });
      }
      load();
    } catch (cause) {
      const failed = { notify: "Pemberitahuan gagal dikirim", resolve: "Insiden gagal ditandai pulih", preNotice: "Kabar H-1 gagal dikirim", start: "Maintenance gagal dimulai" }[action];
      toast.danger(failed, { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  };

  const active = incidents?.filter((i) => i.status === "ACTIVE") ?? [];
  const scheduled = incidents?.filter((i) => i.status === "SCHEDULED") ?? [];
  const resolved = incidents?.filter((i) => i.status === "RESOLVED") ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gangguan area"
        description="Kabari pelanggan sebelum mereka melapor, baik gangguan mendadak maupun maintenance terjadwal, lalu tanyakan lagi setelah pulih. Semua pesan memakai template, tanpa kuota AI"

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

          {scheduled.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="flex items-center gap-2 font-heading text-[15px] font-semibold text-text-primary">
                Maintenance terjadwal
                <Pill tone="neutral" size="xs"><span className="tabular-nums">{scheduled.length}</span></Pill>
              </h2>
              <div className="space-y-3">
                {scheduled.map((i) => (
                  <IncidentCard key={i.id} incident={i} busy={busy} onAct={(incident, action) => setConfirm({ incident, action })} />
                ))}
              </div>
            </div>
          )}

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
                <p className="text-xs text-text-secondary">Pilih jenis, kelurahan terdampak, dan waktunya (WIB).</p>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <div role="radiogroup" aria-label="Jenis insiden" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-secondary p-1">
                {([
                  ["UNPLANNED", "Gangguan mendadak", RadioTower],
                  ["PLANNED", "Maintenance terjadwal", Wrench],
                ] as const).map(([kind, label, Icon]) => {
                  const on = form.kind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setForm((f) => ({ ...f, kind }))}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                        on ? "bg-surface text-text-primary shadow-soft" : "text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
              <TextField value={form.title} onChange={(title) => setForm((f) => ({ ...f, title }))}>
                <Label>Judul</Label>
                <Input placeholder={planned ? "Mis. Peremajaan perangkat OLT" : "Mis. Kabel fiber putus di jalur utama"} />
              </TextField>
              <TextField value={form.description} onChange={(description) => setForm((f) => ({ ...f, description }))}>
                <Label>Catatan internal (opsional)</Label>
                <Input placeholder="Tidak dikirim ke pelanggan" />
              </TextField>
              {planned ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <DateTimeField
                    label="Mulai maintenance (WIB)"
                    value={form.scheduledStart}
                    onChange={(scheduledStart) => setForm((f) => ({ ...f, scheduledStart }))}
                    description="Kabar H-1 menyebut jam ini"
                  />
                  <DateTimeField
                    label="Selesai maintenance (WIB)"
                    value={form.scheduledEnd}
                    onChange={(scheduledEnd) => setForm((f) => ({ ...f, scheduledEnd }))}
                    description={windowError ?? "Dipakai sebagai estimasi selesai"}
                  />
                </div>
              ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                {/* Indonesian date format whatever the browser locale; a native datetime-local shows mm/dd/yyyy. */}
                <DateTimeField
                  label="Mulai sejak (WIB)"
                  value={form.startedAt}
                  onChange={(startedAt) => setForm((f) => ({ ...f, startedAt }))}
                  description="Kosongkan untuk memakai waktu sekarang"
                  labelExtra={
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, startedAt: wibInput(new Date()) }))}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      Isi jam sekarang
                    </button>
                  }
                />
                <DateTimeField
                  label="Estimasi pulih (WIB, opsional)"
                  value={form.estimatedRestoreAt}
                  onChange={(estimatedRestoreAt) => setForm((f) => ({ ...f, estimatedRestoreAt }))}
                />
              </div>
              )}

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
                  {saving ? <Spinner size="sm" color="current" /> : planned ? <CalendarClock className="size-3.5" /> : <RadioTower className="size-3.5" />}
                  {planned ? "Jadwalkan" : "Buat insiden"}
                </Button>
              </div>
            </div>
          </Card>
        </FadeIn>
      </div>

      <ConfirmDialog
        open={!!confirm}
        busy={!!busy}
        title={confirm ? confirmCopy(confirm.incident, confirm.action).title : ""}
        description={confirm ? confirmCopy(confirm.incident, confirm.action).body : null}
        confirmLabel={confirm ? confirmCopy(confirm.incident, confirm.action).label : ""}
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

const n = (v: number) => <strong className="tabular-nums text-text-primary">{v} pelanggan</strong>;

function confirmCopy(i: Incident, action: Action): { title: string; body: React.ReactNode; label: string } {
  const area = i.villages.join(", ");
  if (action === "preNotice") {
    return {
      title: "Kirim kabar H-1?",
      body: <>Pemberitahuan maintenance {i.scheduledStart ? fmt(i.scheduledStart) : ""} dikirim ke {n(Math.max(0, i.affected - i.preNotified))} aktif di {area}. Pesan yang sudah terkirim tidak bisa ditarik.</>,
      label: "Kirim kabar H-1",
    };
  }
  if (action === "start") {
    return {
      title: "Mulai maintenance sekarang?",
      body: <>Status menjadi berjalan dan kabar &quot;Maintenance sedang berjalan&quot; dikirim ke {n(i.affected)} aktif di {area}. Pelanggan yang melapor internet mati selama maintenance langsung diberi info ini, tanpa tiket baru.</>,
      label: "Mulai maintenance",
    };
  }
  if (action === "notify") {
    return {
      title: "Kirim pemberitahuan gangguan?",
      body: <>Pesan pemberitahuan akan dikirim ke {n(Math.max(0, i.affected - i.notified))} aktif di {area}. Pesan yang sudah terkirim tidak bisa ditarik.</>,
      label: "Kirim pemberitahuan",
    };
  }
  return i.type === "PLANNED"
    ? {
        title: "Tandai maintenance selesai?",
        body: <>Status menjadi selesai dan pertanyaan &quot;Internetnya sudah lancar?&quot; dikirim ke {n(i.notified)} yang diberi tahu serta pelanggan yang melapor.</>,
        label: "Tandai selesai",
      }
    : {
        title: "Tandai insiden sudah pulih?",
        body: <>Status menjadi pulih, tiket terkait ditutup, dan pertanyaan &quot;Internetnya sudah lancar?&quot; dikirim ke {n(i.notified)} yang diberi tahu serta pelanggan yang melapor.</>,
        label: "Tandai pulih",
      };
}

function IncidentCard({ incident: i, busy, onAct }: { incident: Incident; busy: string | null; onAct: (i: Incident, a: Action) => void }) {
  const isActive = i.status === "ACTIVE";
  const isScheduled = i.status === "SCHEDULED";
  const planned = i.type === "PLANNED";
  const pending = Math.max(0, i.affected - i.notified);
  const prePending = Math.max(0, i.affected - i.preNotified);
  const progressPct = i.affected > 0 ? Math.min(100, Math.round((i.notified / i.affected) * 100)) : 0;
  const windowLabel = planned && i.scheduledStart && i.scheduledEnd ? `${fmt(i.scheduledStart).replace(" WIB", "")}–${clockWib.format(new Date(i.scheduledEnd))} WIB` : null;
  const status = isScheduled
    ? { tone: "neutral" as const, label: "Akan datang" }
    : isActive
      ? { tone: planned ? ("warning" as const) : ("danger" as const), label: planned ? "Berjalan" : "Aktif" }
      : { tone: "success" as const, label: planned ? "Selesai" : "Pulih" };
  const spinner = (action: Action, icon: React.ReactNode) => (busy === `${i.id}:${action}` ? <Spinner size="sm" color="current" /> : icon);

  return (
    <Card
      className={`rounded-[14px] border bg-surface p-0 shadow-soft ${
        isActive ? `border-l-[3px] border-border ${planned ? "border-l-[var(--warning)]" : "border-l-[var(--danger)]"}` : "border-border"
      }`}
    >
      <div className="space-y-4 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={status.tone} size="xs" dot pulse={isActive && !planned}>{status.label}</Pill>
            <Pill tone="neutral" size="xs">
              {planned ? <Wrench className="size-3" /> : <RadioTower className="size-3" />}
              {INCIDENT_TYPE[i.type]}
            </Pill>
            <h3 className="font-heading text-[15px] font-semibold text-text-primary">{i.title}</h3>
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            {i.villages.join(", ")}
            {planned
              ? ` · jadwal ${windowLabel ?? "—"}${isActive ? ` · mulai ${fmt(i.startedAt)}` : ""}${!isActive && !isScheduled ? ` · selesai ${timeAgo(i.resolvedAt)}` : ""}`
              : ` · sejak ${fmt(i.startedAt)}${isActive ? ` · estimasi pulih ${i.estimatedRestoreAt ? fmt(i.estimatedRestoreAt) : "belum ada"}` : ` · pulih ${timeAgo(i.resolvedAt)}`}`}
          </p>
          {i.description && <p className="mt-1 text-xs text-text-secondary">{i.description}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat icon={<Users className="size-3.5" />} label="Terdampak" value={numberFormat.format(i.affected)} hint="Pelanggan aktif di kelurahan terdampak saat ini" />
          {planned ? (
            <>
              <Stat icon={<CalendarClock className="size-3.5" />} label="Kabar H-1" value={numberFormat.format(i.preNotified)} />
              <Stat icon={<BellRing className="size-3.5" />} label="Kabar mulai" value={numberFormat.format(i.notified)} />
            </>
          ) : (
            <>
              <Stat icon={<BellRing className="size-3.5" />} label="Diberi tahu" value={numberFormat.format(i.notified)} />
              <Stat icon={<Clock3 className="size-3.5" />} label="Lapor duluan" value={numberFormat.format(i.reportedBeforeNotice)} hint="Sudah melapor sebelum pemberitahuan sampai" />
            </>
          )}
          <Stat icon={<TicketCheck className="size-3.5" />} label="Tiket terkait" value={i.openTickets ? `${i.tickets} (${i.openTickets} aktif)` : i.tickets} />
        </div>

        {isActive && !planned && i.affected > 0 && (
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

        {!isActive && !isScheduled && i.followUpSent > 0 && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            <Pill tone="success" size="xs"><ThumbsUp className="size-3" /> Sudah lancar: <span className="tabular-nums">{i.followUpOk}</span></Pill>
            <Pill tone="danger" size="xs"><TriangleAlert className="size-3" /> Masih bermasalah: <span className="tabular-nums">{i.followUpDown}</span></Pill>
            <Pill tone="neutral" size="xs">Belum menjawab: <span className="tabular-nums">{i.followUpSent - i.followUpOk - i.followUpDown}</span></Pill>
          </div>
        )}

        {isScheduled && (
          <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3.5">
            <Button size="sm" variant="primary" isDisabled={prePending === 0 || !!busy} onPress={() => onAct(i, "preNotice")}>
              {spinner("preNotice", <BellRing className="size-3.5" />)}
              {prePending === 0 ? "Kabar H-1 sudah terkirim" : `Kirim kabar H-1 (${prePending})`}
            </Button>
            <Button size="sm" variant="secondary" isDisabled={!!busy} onPress={() => onAct(i, "start")}>
              {spinner("start", <Play className="size-3.5" />)}
              Mulai maintenance
            </Button>
          </div>
        )}

        {isActive && planned && (
          <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3.5">
            <Button size="sm" variant="primary" isDisabled={!!busy} onPress={() => onAct(i, "resolve")}>
              {spinner("resolve", <CheckCircle2 className="size-3.5" />)}
              Selesai
            </Button>
          </div>
        )}

        {isActive && !planned && (
          <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3.5">
            <Button size="sm" variant="primary" isDisabled={pending === 0 || !!busy} onPress={() => onAct(i, "notify")}>
              {spinner("notify", <BellRing className="size-3.5" />)}
              {pending === 0 ? "Semua sudah diberi tahu" : `Beri tahu terdampak (${pending})`}
            </Button>
            <Button size="sm" variant="secondary" isDisabled={!!busy} onPress={() => onAct(i, "resolve")}>
              {spinner("resolve", <CheckCircle2 className="size-3.5" />)}
              Tandai pulih
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
