"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { CalendarClock, Check, CheckCircle2, ChevronDown, List, CircleSlash, Clock3, Gauge, Image as ImageIcon, MapPin, Megaphone, Mic, RadioTower, Receipt, Truck, UserRound, Wrench } from "lucide-react";
import Pill from "@/components/ui/Pill";
import { fullDate, INVOICE_STATUS, rupiah, TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS, VISIT_SLOT, VISIT_STATUS, VISIT_STEPS } from "@/lib/format";

export type ChatMessage = {
  id: string;
  sender: string;
  type: string;
  content: string;
  payload?: unknown;
  usedAi?: boolean;
  createdAt?: string;
};

/** A button press the customer can make: `button` is routed by the bot, `label` is what the chat shows. */
export type ChatAction = { button: string; label: string };

type Area = { id: string; city: string; district: string; village: string; isCovered: boolean };
type Pkg = { id: string; name: string; speedMbps: number; monthlyPrice: number; installFee: number };
type Payload = {
  buttons?: Array<string | { id: string; label: string }>;
  /** Progress 3 Fase 7: more than 3 options, opened from one "Lihat pilihan" button. */
  list?: { label?: string; items: Array<string | { id: string; label: string }> };
  areas?: Area[];
  packages?: Pkg[];
  slots?: boolean;
  invoice?: { period: string; amount: number; dueDate: string; status: string };
  package?: { name: string };
  ticket?: { id: string; category: string; status: string; priority?: string; incidentId?: string | null };
  template?: string;
  title?: string;
  startedAt?: string;
  estimatedRestoreAt?: string | null;
  /** Progress 3 Fase 5: maintenance notice (template maintenance_notice). */
  stage?: "PRE_NOTICE" | "START";
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  /** outage_resolved after a planned maintenance. */
  planned?: boolean;
  /** Campaign template category; MARKETING messages carry the "Berhenti promo" button. */
  category?: string;
  /** Fase 4: schedule form (date list + 3 slots). */
  visitSchedule?: { ticketId: string; dates: { value: string; label: string }[]; slots: { value: string; label: string }[] };
  /** Fase 4: technician visit status (template visit_update / visit_done). */
  visit?: Visit;
};

export type Visit = {
  id: string;
  ticketId: string;
  status: string;
  technicianName?: string | null;
  dateLabel?: string;
  timeSlot: string;
  etaLabel?: string | null;
  delayReason?: string | null;
  delayCount?: number;
};

const dayTime = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const at = (iso?: string | null) => (iso ? dayTime.format(new Date(iso)) : null);
/** Maintenance windows are announced in WIB, so the card shows WIB whatever the device zone is. */
const wibTime = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });
const atWib = (iso?: string | null) => (iso ? `${wibTime.format(new Date(iso)).replace(/(\d{2})[.:](\d{2})$/, "$1.$2")} WIB` : null);

const payloadOf = (message: ChatMessage) => (message.payload && typeof message.payload === "object" ? message.payload : {}) as Payload;

function SlotCard({ interactive, disabled, onAction }: { interactive: boolean; disabled?: boolean; onAction?: (action: ChatAction) => void }) {
  // The backend books the slot three days ahead (morning); mark it clearly as an estimate.
  const [date] = useState(() => new Date(Date.now() + 3 * 86400000));
  return (
    <div className="min-w-[220px]">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-text-secondary">
        <CalendarClock className="size-3.5" /> Jadwal pemasangan
      </p>
      <div className="rounded-xl border border-accent/25 bg-accent-soft/60 p-3">
        <p className="text-sm font-semibold tabular-nums text-text-primary">{fullDate(date)}</p>
        <p className="mt-0.5 text-xs text-text-secondary">Pagi · 08.00–11.00 (estimasi H+3)</p>
      </div>
      {interactive && (
        <Button size="sm" variant="primary" className="mt-3 w-full" isDisabled={disabled} onPress={() => onAction?.({ button: "confirm_order", label: "Konfirmasi jadwal pemasangan" })}>
          Konfirmasi jadwal
        </Button>
      )}
    </div>
  );
}

/** Schedule form in the chat (WhatsApp Flows in production): pick a date from the list, then a slot. */
function VisitScheduleCard({
  content,
  schedule,
  interactive,
  disabled,
  onAction,
}: {
  content: string;
  schedule: NonNullable<Payload["visitSchedule"]>;
  interactive: boolean;
  disabled?: boolean;
  onAction?: (action: ChatAction) => void;
}) {
  const [date, setDate] = useState(schedule.dates[0]?.value ?? "");
  const [slot, setSlot] = useState<string | null>(null);
  const dateLabel = schedule.dates.find((d) => d.value === date)?.label ?? date;

  return (
    <div className="w-full min-w-[240px] max-w-sm">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-text-secondary">
        <CalendarClock className="size-3.5" /> Jadwal kunjungan teknisi
      </p>
      <p className="text-sm leading-6">{content}</p>

      <fieldset className="mt-3" disabled={!interactive || disabled}>
        <legend className="mb-1.5 text-xs font-medium text-text-secondary">Tanggal</legend>
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
          {schedule.dates.map((d) => (
            <label key={d.value} className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-surface-secondary has-[:focus-visible]:bg-surface-secondary">
              <span className={date === d.value ? "font-medium text-text-primary" : "text-text-primary"}>{d.label}</span>
              <input type="radio" name={`visit-date-${schedule.ticketId}`} value={d.value} checked={date === d.value} onChange={() => setDate(d.value)} className="size-4 accent-[var(--accent)]" />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-3" disabled={!interactive || disabled}>
        <legend className="mb-1.5 text-xs font-medium text-text-secondary">Waktu</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {schedule.slots.map((s) => {
            const [name, hours] = (VISIT_SLOT[s.value] ?? s.label).split(" · ");
            const active = slot === s.value;
            return (
              <button
                key={s.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSlot(s.value)}
                className={`rounded-lg border px-2 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 ${
                  active ? "border-accent bg-accent-soft text-accent-strong" : "border-border bg-white text-text-primary hover:bg-surface-secondary"
                }`}
              >
                <span className="block text-sm font-medium">{name}</span>
                <span className="block text-[11px] tabular-nums text-text-secondary">{hours}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {interactive && (
        <Button
          size="sm"
          variant="primary"
          className="mt-3 w-full"
          isDisabled={disabled || !slot || !date}
          onPress={() => slot && onAction?.({ button: `visit_pick:${schedule.ticketId}:${date}:${slot}`, label: `Jadwal teknisi: ${dateLabel}, ${(VISIT_SLOT[slot] ?? slot).toLowerCase().replace(" · ", " (")})` })}
        >
          Konfirmasi jadwal
        </Button>
      )}
    </div>
  );
}

/** Technician visit status: the step it is at, then the details the customer needs. */
function VisitStatusCard({ visit, content }: { visit: Visit; content: string }) {
  const status = VISIT_STATUS[visit.status] ?? { label: visit.status, tone: "neutral" as const };
  const late = visit.status === "DELAYED";
  // A late technician is still on the way; the stepper stays on that step and turns amber.
  const step = VISIT_STEPS.indexOf((late ? "ON_THE_WAY" : visit.status) as (typeof VISIT_STEPS)[number]);
  return (
    <div className="w-full min-w-[240px] max-w-sm">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
          <Truck className="size-3.5" /> Kunjungan teknisi
        </p>
        <Pill tone={status.tone} size="xs" dot>{status.label}</Pill>
      </div>
      {visit.status !== "CANCELLED" && step >= 0 && (
        <ol className="mb-3 grid grid-cols-5 gap-1" aria-label={`Tahap kunjungan: ${status.label}`}>
          {VISIT_STEPS.map((s, i) => (
            <li key={s} className={`h-1 rounded-full ${i < step ? "bg-accent" : i === step ? (late ? "bg-[var(--warning)]" : "bg-accent") : "bg-border"}`} />
          ))}
        </ol>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-text-secondary">Jadwal</dt>
        <dd className="font-medium tabular-nums text-text-primary">{visit.dateLabel} · {(VISIT_SLOT[visit.timeSlot] ?? visit.timeSlot).split(" · ")[0]}</dd>
        {visit.technicianName && (
          <>
            <dt className="text-text-secondary">Teknisi</dt>
            <dd className="flex items-center gap-1 font-medium text-text-primary"><UserRound className="size-3 text-text-secondary" />{visit.technicianName}</dd>
          </>
        )}
        {visit.etaLabel && (late || visit.status === "ON_THE_WAY") && (
          <>
            <dt className="text-text-secondary">Perkiraan tiba</dt>
            <dd className="font-medium tabular-nums text-text-primary">{visit.etaLabel}</dd>
          </>
        )}
      </dl>
      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6">{content}</p>
    </div>
  );
}

const BUTTON_IDS: Record<string, string> = {
  "cek cakupan": "cek_cakupan",
  "lihat paket": "lihat_paket",
  kembali: "menu",
  menu: "menu",
  "cek tagihan": "cek_tagihan",
};

const toButton = (b: string | { id: string; label: string }) =>
  typeof b === "string"
    ? { id: BUTTON_IDS[b.trim().toLowerCase()] ?? b.trim().toLowerCase().replace(/\s+/g, "_"), label: b }
    : b;

/**
 * Progress 3 Fase 7: WhatsApp-style list message. One "Lihat pilihan" button opens the options as a
 * radio list; arrow keys move between options, Enter or the send button picks one.
 */
function ListMessage({ message, items, label, interactive, disabled, onAction }: { message: ChatMessage; items: { id: string; label: string }[]; label: string; interactive: boolean; disabled?: boolean; onAction?: (action: ChatAction) => void }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const panelId = useId();
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const choose = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item) onAction?.({ button: item.id, label: item.label });
  };
  const move = (from: number, step: number) => {
    const next = (from + step + items.length) % items.length;
    setPicked(items[next]!.id);
    optionRefs.current[next]?.focus();
  };

  return (
    <div>
      <p className="whitespace-pre-wrap leading-6">{message.content}</p>
      {!interactive ? (
        <ul className="mt-3 space-y-1 border-t border-border pt-2 text-xs text-text-secondary">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-2">
              <span aria-hidden className="size-1 rounded-full bg-text-muted" />
              {i.label}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            disabled={disabled}
            onClick={() => setOpen((o) => !o)}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-accent/25 bg-white text-sm font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
          >
            <List className="size-4" aria-hidden />
            {label}
            <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open && (
            <div id={panelId} className="mt-2 overflow-hidden rounded-xl border border-border bg-surface">
              <div role="radiogroup" aria-label={label} className="divide-y divide-border">
                {items.map((item, index) => {
                  const selected = picked === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected || (!picked && index === 0) ? 0 : -1}
                      disabled={disabled}
                      onClick={() => setPicked(item.id)}
                      onDoubleClick={() => choose(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); move(index, 1); }
                        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); move(index, -1); }
                        else if (e.key === "Enter") { e.preventDefault(); choose(item.id); }
                      }}
                      className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm text-text-primary transition-colors hover:bg-surface-secondary focus-visible:bg-surface-secondary focus-visible:outline-none"
                    >
                      {item.label}
                      <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded-full border ${selected ? "border-accent" : "border-border"}`}>
                        {selected && <span className="size-2 rounded-full bg-accent" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="border-t border-border p-2">
                <Button size="sm" fullWidth isDisabled={disabled || !picked} onPress={() => picked && choose(picked)} className="rounded-lg bg-accent font-medium text-white">
                  Kirim pilihan
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** True when the message carries structured content worth rendering as more than text. */
export function isRich(message: ChatMessage) {
  const p = payloadOf(message);
  return (
    (message.type === "LIST" && Array.isArray(p.list?.items)) ||
    ((message.type === "BUTTONS" || message.type === "TEMPLATE") && Array.isArray(p.buttons)) ||
    p.template === "outage_notice" ||
    p.template === "maintenance_notice" ||
    (p.template === "visit_update" && !!p.visit) ||
    (message.type === "CARD" && !!p.visitSchedule) ||
    (message.type === "CARD" && (p.areas || p.packages || p.slots || p.invoice || p.ticket)) ||
    (message.sender === "CUSTOMER" && (message.type === "IMAGE" || message.type === "AUDIO"))
  );
}

/**
 * Renders BUTTONS / CARD payloads from the bot flows.
 * With `onAction` the buttons are live (customer simulator); without it they are read-only (CS inbox).
 */
export default function RichContent({
  message,
  onAction,
  disabled,
}: {
  message: ChatMessage;
  onAction?: (action: ChatAction) => void;
  disabled?: boolean;
}) {
  const p = payloadOf(message);
  const interactive = Boolean(onAction);

  if (message.sender === "CUSTOMER" && (message.type === "IMAGE" || message.type === "AUDIO")) {
    const isImage = message.type === "IMAGE";
    // A transcribed voice note carries the customer's words; the bot and the CS both read them as text.
    const said = !isImage && message.content && message.content !== "[voice note]" ? message.content : null;
    if (said) {
      return (
        <span className="block">
          <span className="mb-1 flex items-center gap-1.5 text-xs opacity-75">
            <Mic className="size-3.5" aria-hidden="true" /> Voice note, ditranskrip
          </span>
          <span className="block whitespace-pre-wrap">{said}</span>
        </span>
      );
    }
    return (
      <span className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/15">
          {isImage ? <ImageIcon className="size-4" /> : <Mic className="size-4" />}
        </span>
        <span>
          <span className="block text-sm font-medium">{isImage ? "Foto terkirim" : "Voice note terkirim"}</span>
          <span className="block text-xs opacity-75">Diproses sementara, tidak disimpan</span>
        </span>
      </span>
    );
  }

  if (p.template === "outage_notice") {
    return (
      <div className="min-w-[230px] max-w-sm">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-warning-fg">
            <RadioTower className="size-3.5" /> Info gangguan area
          </p>
          <Pill tone="warning" size="xs" dot>Sedang ditangani</Pill>
        </div>
        {p.title && <p className="font-heading text-[15px] font-semibold leading-snug text-text-primary">{p.title}</p>}
        <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-border/70 bg-canvas px-2.5 py-1.5">
            <dt className="flex items-center gap-1 text-text-secondary"><Clock3 className="size-3" /> Sejak</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-text-primary">{at(p.startedAt) ?? "—"}</dd>
          </div>
          <div className="rounded-lg border border-border/70 bg-canvas px-2.5 py-1.5">
            <dt className="flex items-center gap-1 text-text-secondary"><CheckCircle2 className="size-3" /> Estimasi pulih</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-text-primary">{at(p.estimatedRestoreAt) ?? "Belum ada"}</dd>
          </div>
        </dl>
        <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6">{message.content}</p>
      </div>
    );
  }

  if (p.template === "maintenance_notice") {
    const running = p.stage === "START";
    return (
      <div className="min-w-[230px] max-w-sm">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Wrench className="size-3.5" /> Maintenance terjadwal
          </p>
          <Pill tone={running ? "warning" : "neutral"} size="xs" dot>{running ? "Sedang berjalan" : "Akan datang"}</Pill>
        </div>
        {p.title && <p className="font-heading text-[15px] font-semibold leading-snug text-text-primary">{p.title}</p>}
        <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-border/70 bg-canvas px-2.5 py-1.5">
            <dt className="flex items-center gap-1 text-text-secondary"><CalendarClock className="size-3" /> Mulai</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-text-primary">{atWib(p.scheduledStart) ?? "—"}</dd>
          </div>
          <div className="rounded-lg border border-border/70 bg-canvas px-2.5 py-1.5">
            <dt className="flex items-center gap-1 text-text-secondary"><CheckCircle2 className="size-3" /> {running ? "Estimasi selesai" : "Selesai"}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-text-primary">{atWib(p.scheduledEnd) ?? "—"}</dd>
          </div>
        </dl>
        <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6">{message.content}</p>
      </div>
    );
  }

  if (p.template === "visit_update" && p.visit) return <VisitStatusCard visit={p.visit} content={message.content} />;

  if (message.type === "CARD" && p.visitSchedule) {
    return <VisitScheduleCard content={message.content} schedule={p.visitSchedule} interactive={interactive} disabled={disabled} onAction={onAction} />;
  }

  if (message.type === "LIST" && Array.isArray(p.list?.items)) {
    return <ListMessage message={message} items={p.list.items.map(toButton)} label={p.list.label || "Lihat pilihan"} interactive={interactive} disabled={disabled} onAction={onAction} />;
  }

  // Campaign and outage templates carry buttons too ("Berhenti promo", "Sudah lancar"), so they render the same way.
  if ((message.type === "BUTTONS" || message.type === "TEMPLATE") && Array.isArray(p.buttons)) {
    return (
      <div>
        {p.category === "MARKETING" && (
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Megaphone className="size-3.5" /> Info promo
          </p>
        )}
        {p.template === "visit_done" && (
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-success-fg">
            <CheckCircle2 className="size-3.5" /> Kunjungan teknisi selesai
          </p>
        )}
        {p.template === "outage_resolved" && (
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-success-fg">
            <CheckCircle2 className="size-3.5" /> {p.planned ? "Maintenance selesai" : "Jaringan pulih"}
          </p>
        )}
        <p className="whitespace-pre-wrap leading-6">{message.content}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.buttons.map(toButton).map(({ id, label }) =>
            interactive ? (
              <Button
                key={id}
                size="sm"
                variant="secondary"
                isDisabled={disabled}
                onPress={() => onAction?.({ button: id, label })}
                className="rounded-full border border-accent/25 bg-white font-medium text-accent hover:bg-accent-soft"
              >
                {label}
              </Button>
            ) : (
              <span key={id} className="rounded-full border border-border bg-surface-secondary px-2.5 py-1 text-xs font-medium text-text-secondary">
                {label}
              </span>
            ),
          )}
        </div>
      </div>
    );
  }

  if (p.areas) {
    const areas = p.areas;
    return (
      <div className="min-w-[220px]">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-text-secondary">
          <MapPin className="size-3.5" /> Area layanan
        </p>
        <ul className="space-y-1.5">
          {areas.slice(0, 8).map((area) => (
            <li key={area.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-canvas px-2.5 py-1.5 text-[13px]">
              <span className="min-w-0 truncate text-text-primary">
                {area.village}
                <span className="text-text-secondary">, {area.district}</span>
              </span>
              {area.isCovered ? <Check className="size-4 shrink-0 text-success-fg" /> : <CircleSlash className="size-4 shrink-0 text-text-secondary" />}
            </li>
          ))}
        </ul>
        {areas.length === 0 && <p className="text-sm text-text-secondary">Belum ada data area.</p>}
        {interactive && (
          <Button size="sm" variant="primary" className="mt-3 w-full" isDisabled={disabled} onPress={() => onAction?.({ button: "lihat_paket", label: "Lihat paket" })}>
            Lihat paket
          </Button>
        )}
      </div>
    );
  }

  if (p.packages) {
    const packages = p.packages;
    return (
      <div>
        <p className="mb-2 text-xs font-medium text-text-secondary">Pilihan paket</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {packages.map((pkg, index) => (
            <div key={pkg.id} className="relative rounded-xl border border-border bg-white p-3">

              <p className="font-heading text-sm font-medium text-text-primary">{pkg.name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-text-secondary">
                <Gauge className="size-3.5" /> {pkg.speedMbps} Mbps
              </p>
              <p className="mt-2 font-heading text-base font-semibold tabular-nums text-accent">
                {rupiah(pkg.monthlyPrice)}
                <span className="text-xs font-normal text-text-secondary">/bln</span>
              </p>
              <p className="text-[11px] tabular-nums text-text-secondary">Pasang {rupiah(pkg.installFee)}</p>
              {interactive && (
                <Button
                  size="sm"
                  variant={index === 1 ? "primary" : "secondary"}
                  className="mt-2.5 w-full"
                  isDisabled={disabled}
                  onPress={() => onAction?.({ button: `select_pkg_${pkg.id}`, label: `Saya pilih ${pkg.name} (${pkg.speedMbps} Mbps)` })}
                >
                  Pilih
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (p.slots) {
    return <SlotCard interactive={interactive} disabled={disabled} onAction={onAction} />;
  }

  if (p.invoice) {
    const status = INVOICE_STATUS[p.invoice.status] ?? { label: p.invoice.status, tone: "neutral" as const };
    return (
      <div className="min-w-[230px]">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Receipt className="size-3.5" /> Tagihan {p.invoice.period}
          </p>
          <Pill tone={status.tone} size="xs">{status.label}</Pill>
        </div>
        <p className="font-heading text-2xl font-semibold tabular-nums text-text-primary">{rupiah(p.invoice.amount)}</p>
        <p className="mt-1 text-xs tabular-nums text-text-secondary">
          {p.package?.name ? `${p.package.name} · ` : ""}Jatuh tempo {fullDate(p.invoice.dueDate)}
        </p>
      </div>
    );
  }

  if (p.ticket) {
    const status = TICKET_STATUS[p.ticket.status] ?? { label: p.ticket.status, tone: "neutral" as const };
    const priority = p.ticket.priority ? TICKET_PRIORITY[p.ticket.priority] ?? { label: p.ticket.priority, tone: "neutral" as const } : null;
    return (
      <div className="min-w-[220px]">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-text-secondary">
          <Wrench className="size-3.5" /> Tiket laporan
        </p>
        <p className="font-mono text-base font-semibold tabular-nums text-text-primary">#{String(p.ticket.id).slice(-6).toUpperCase()}</p>
        <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-xs">
          <dt className="text-text-secondary">Kategori</dt>
          <dd className="font-medium text-text-primary">{TICKET_CATEGORY[p.ticket.category] ?? p.ticket.category}</dd>
          {priority && (
            <>
              <dt className="text-text-secondary">Prioritas</dt>
              <dd><Pill tone={priority.tone} size="xs">{priority.label}</Pill></dd>
            </>
          )}
          <dt className="text-text-secondary">Status</dt>
          <dd><Pill tone={status.tone} size="xs" dot>{status.label}</Pill></dd>
        </dl>
        {p.ticket.incidentId && (
          <p className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-warning-bg px-2.5 py-1.5 text-[11px] font-medium text-warning-fg">
            <RadioTower className="size-3.5 shrink-0" /> Terkait gangguan di area Kakak
          </p>
        )}
      </div>
    );
  }

  return <p className="whitespace-pre-wrap">{message.content}</p>;
}
