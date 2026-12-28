"use client";

import { useState } from "react";
import { Button, Input, Label, TextField, toast } from "@heroui/react";
import { Truck } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { VISIT_RESOLUTION, VISIT_SLOT, VISIT_STATUS } from "@/lib/format";
import Pill from "@/components/ui/Pill";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

export type VisitEvent = { id: string; status: string; note?: string | null; createdAt: string };
export type TicketVisit = {
  id: string;
  ticketId: string;
  status: string;
  technicianName?: string | null;
  scheduledDate: string;
  timeSlot: string;
  eta?: string | null;
  delayReason?: string | null;
  delayCount: number;
  doneAt?: string | null;
  resolutionAnswer?: string | null;
  events: VisitEvent[];
};

/** Same moves the backend allows (simulates the technician app). */
const NEXT: Record<string, string[]> = {
  SCHEDULED: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["ON_THE_WAY", "DELAYED", "CANCELLED"],
  ON_THE_WAY: ["ARRIVED", "DELAYED"],
  DELAYED: ["ON_THE_WAY", "ARRIVED", "DELAYED"],
  ARRIVED: ["DONE"],
  DONE: [],
  CANCELLED: [],
};

const ACTION_LABEL: Record<string, string> = {
  ASSIGNED: "Tugaskan teknisi",
  ON_THE_WAY: "Menuju lokasi",
  DELAYED: "Tandai terlambat",
  ARRIVED: "Tiba di lokasi",
  DONE: "Perbaikan selesai",
  CANCELLED: "Batalkan",
};

/** "14.30" or "14:30" -> "14:30"; null when it is not a time. */
const toEta = (value: string) => {
  const m = value.trim().match(/^([01]?\d|2[0-3])[.:]([0-5]\d)$/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
};

// Visit times are Jakarta times (WIB) whatever the browser's time zone.
const TZ = "Asia/Jakarta";
const time = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const clock = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).replace(":", ".");
const visitDay = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

/** The WhatsApp text the customer will get, shown before the CS confirms. */
function preview(status: string, visit: TicketVisit, form: { technician: string; eta: string; reason: string }) {
  const slot = (VISIT_SLOT[visit.timeSlot] ?? visit.timeSlot).toLowerCase().replace(" · ", " (") + ")";
  const eta = (toEta(form.eta) ?? form.eta).replace(":", ".");
  switch (status) {
    case "ASSIGNED":
      return `Teknisi ${(form.technician.trim() || "Demo (dipilih otomatis)").replace(/^Teknisi\s+/, "")} sudah ditugaskan untuk kunjungan ${visitDay(visit.scheduledDate)}, slot ${slot}.`;
    case "ON_THE_WAY":
      return `Teknisi sedang menuju lokasi Kakak, perkiraan tiba pukul ${eta} WIB.`;
    case "DELAYED":
      return `Mohon maaf Kak, teknisi terlambat karena ${form.reason.trim()}. Perkiraan tiba yang baru pukul ${eta} WIB.`;
    case "ARRIVED":
      return "Teknisi sudah tiba di lokasi Kakak.";
    case "DONE":
      return "Perbaikan sudah selesai. Internetnya sudah normal, Kak? (tombol: Sudah normal / Belum)";
    case "CANCELLED":
      return "Kunjungan teknisi dibatalkan. Kalau masih ada gangguan, kabari kami ya, Kak.";
    default:
      return "";
  }
}

/** Visit timeline and the status buttons for one ticket. Every change messages the customer. */
export default function VisitPanel({ visit, onChanged }: { visit: TicketVisit; onChanged: (visit: TicketVisit) => void }) {
  const [form, setForm] = useState({ technician: "", eta: "", reason: "" });
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const status = VISIT_STATUS[visit.status] ?? { label: visit.status, tone: "neutral" as const };
  const resolution = visit.resolutionAnswer ? VISIT_RESOLUTION[visit.resolutionAnswer] : null;
  const next = NEXT[visit.status] ?? [];
  const needsEta = next.some((s) => s === "ON_THE_WAY" || s === "DELAYED");
  const awaitingAnswer = visit.status === "DONE" && !visit.resolutionAnswer;

  const ask = (target: string) => {
    if ((target === "ON_THE_WAY" || target === "DELAYED") && !toEta(form.eta)) {
      toast.danger("Isi perkiraan jam tiba dulu", { description: "Format 24 jam, mis. 14.30" });
      return;
    }
    if (target === "DELAYED" && !form.reason.trim()) {
      toast.danger("Alasan keterlambatan wajib diisi", { description: "Alasan ini dikirim ke pelanggan." });
      return;
    }
    setPending(target);
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const updated = await api<TicketVisit>(`/api/visits/${visit.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: pending, technicianName: form.technician || null, etaTime: toEta(form.eta), delayReason: form.reason || null }),
      });
      onChanged(updated);
      toast.success(`Kunjungan: ${VISIT_STATUS[pending]?.label ?? pending}`, { description: "Kabar sudah terkirim ke pelanggan." });
      setForm((f) => ({ ...f, reason: "" }));
      setPending(null);
    } catch (cause) {
      toast.danger("Status kunjungan gagal diubah", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-surface p-4" aria-label="Kunjungan teknisi">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Truck className="size-3.5" /> Kunjungan teknisi
          </p>
          <p className="mt-1 text-sm font-medium tabular-nums text-text-primary">
            {visitDay(visit.scheduledDate)} · {VISIT_SLOT[visit.timeSlot] ?? visit.timeSlot}
          </p>
          <p className="text-xs text-text-secondary">
            {visit.technicianName ?? "Teknisi belum ditugaskan"}
            {visit.eta && (visit.status === "ON_THE_WAY" || visit.status === "DELAYED") ? ` · perkiraan tiba ${clock(visit.eta)} WIB` : ""}
            {visit.delayCount > 0 ? ` · terlambat ${visit.delayCount}x` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone={status.tone} size="xs" dot>{status.label}</Pill>
          {resolution && <Pill tone={resolution.tone} size="xs">{resolution.label}</Pill>}
        </div>
      </div>

      <ol className="mt-4 space-y-0">
        {visit.events.map((event, i) => {
          const s = VISIT_STATUS[event.status] ?? { label: event.status, tone: "neutral" as const };
          const last = i === visit.events.length - 1;
          return (
            <li key={event.id} className="relative flex gap-3 pb-3 last:pb-0">
              {!last && <span className="absolute left-[3px] top-3 h-full w-px bg-border" aria-hidden="true" />}
              <span className={`relative mt-1.5 size-[7px] shrink-0 rounded-full ${event.status === "DELAYED" ? "bg-[var(--warning)]" : last ? "bg-accent" : "bg-text-secondary/40"}`} aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium text-text-primary">{s.label}</span>
                  <span className="text-xs tabular-nums text-text-secondary">{time.format(new Date(event.createdAt))}</span>
                </p>
                {event.note && <p className="text-xs text-text-secondary">{event.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {awaitingAnswer && (
        <p className="mt-3 rounded-lg bg-surface-secondary px-3 py-2 text-xs text-text-secondary">
          Menunggu jawaban pelanggan “Sudah normal / Belum”. Tiket baru ditutup setelah pelanggan menjawab, atau otomatis setelah 24 jam tanpa jawaban.
        </p>
      )}

      {next.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          {(visit.status === "SCHEDULED" || needsEta) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {visit.status === "SCHEDULED" && (
                <TextField value={form.technician} onChange={(technician) => setForm((f) => ({ ...f, technician }))}>
                  <Label>Nama teknisi (opsional)</Label>
                  <Input placeholder="Kosongkan = teknisi demo" />
                </TextField>
              )}
              {needsEta && (
                <TextField value={form.eta} onChange={(eta) => setForm((f) => ({ ...f, eta }))}>
                  <Label>Perkiraan tiba (WIB)</Label>
                  {/* Plain text so the format stays 24-hour Indonesian whatever the browser locale. */}
                  <Input inputMode="numeric" placeholder="Mis. 14.30" maxLength={5} />
                </TextField>
              )}
              {next.includes("DELAYED") && (
                <TextField value={form.reason} onChange={(reason) => setForm((f) => ({ ...f, reason }))}>
                  <Label>Alasan terlambat</Label>
                  <Input placeholder="Mis. hujan deras" />
                </TextField>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {next.map((target) => (
              <Button
                key={target}
                size="sm"
                variant={target === "CANCELLED" ? "ghost" : target === "DELAYED" ? "secondary" : "primary"}
                className={target === "CANCELLED" ? "text-[var(--danger)]" : undefined}
                onPress={() => ask(target)}
              >
                {ACTION_LABEL[target] ?? target}
              </Button>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pending != null}
        title={pending ? `${ACTION_LABEL[pending]}?` : ""}
        description={
          pending ? (
            <>
              <span className="block">Pesan ini langsung terkirim ke pelanggan:</span>
              <span className="mt-2 block rounded-lg bg-surface-secondary px-3 py-2 text-text-primary">{preview(pending, visit, form)}</span>
              {pending === "DELAYED" && visit.delayCount >= 1 && (
                <span className="mt-2 block text-warning-fg">Ini keterlambatan kedua: percakapan diserahkan ke CS dengan prioritas mendesak.</span>
              )}
            </>
          ) : null
        }
        confirmLabel="Kirim kabar"
        tone={pending === "CANCELLED" ? "danger" : "primary"}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
