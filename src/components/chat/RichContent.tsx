"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { CalendarClock, Check, CheckCircle2, CircleSlash, Clock3, Gauge, Image as ImageIcon, MapPin, Megaphone, Mic, RadioTower, Receipt, Wrench } from "lucide-react";
import Pill from "@/components/ui/Pill";
import { fullDate, INVOICE_STATUS, rupiah, TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/format";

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
  /** Campaign template category; MARKETING messages carry the "Berhenti promo" button. */
  category?: string;
};

const dayTime = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const at = (iso?: string | null) => (iso ? dayTime.format(new Date(iso)) : null);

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

/** True when the message carries structured content worth rendering as more than text. */
export function isRich(message: ChatMessage) {
  const p = payloadOf(message);
  return (
    ((message.type === "BUTTONS" || message.type === "TEMPLATE") && Array.isArray(p.buttons)) ||
    p.template === "outage_notice" ||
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

  // Campaign and outage templates carry buttons too ("Berhenti promo", "Sudah lancar"), so they render the same way.
  if ((message.type === "BUTTONS" || message.type === "TEMPLATE") && Array.isArray(p.buttons)) {
    return (
      <div>
        {p.category === "MARKETING" && (
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Megaphone className="size-3.5" /> Info promo
          </p>
        )}
        {p.template === "outage_resolved" && (
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-success-fg">
            <CheckCircle2 className="size-3.5" /> Jaringan pulih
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
