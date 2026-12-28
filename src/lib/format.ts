export const numberFormat = new Intl.NumberFormat("id-ID");

export const rupiah = (value: number | null | undefined) =>
  value == null ? "—" : `Rp${numberFormat.format(value)}`;

const relative = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
const timeOnly = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const dateShort = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const dateLong = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** "baru saja", "5 menit lalu", "09:41" (today), "12 Nov" (older). */
export function timeAgo(input?: string | Date | null) {
  if (!input) return "";
  const date = new Date(input);
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 45) return "baru saja";
  if (diff < 3600) return relative.format(-Math.round(diff / 60), "minute");
  if (new Date().toDateString() === date.toDateString()) return timeOnly.format(date);
  if (diff < 7 * 86400) return relative.format(-Math.round(diff / 86400), "day");
  return dateShort.format(date);
}

export const clock = (input?: string | Date | null) => (input ? timeOnly.format(new Date(input)) : "");
export const fullDate = (input?: string | Date | null) => (input ? dateLong.format(new Date(input)) : "—");
export const shortDate = (input?: string | Date | null) => (input ? dateShort.format(new Date(input)) : "");

export const initials = (name?: string | null) =>
  (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export type Tone = "accent" | "serve" | "retain" | "success" | "warning" | "danger" | "neutral" | "info";

export const STAGE: Record<string, { label: string; tone: Tone }> = {
  ACQUIRE: { label: "Dapatkan", tone: "accent" },
  SUPPORT: { label: "Layani", tone: "serve" },
  RETAIN: { label: "Pertahankan", tone: "retain" },
};

export const CONVERSATION_STATUS: Record<string, { label: string; tone: Tone }> = {
  BOT: { label: "Ditangani bot", tone: "neutral" },
  NEEDS_HUMAN: { label: "Perlu CS", tone: "warning" },
  HUMAN: { label: "Ditangani CS", tone: "accent" },
  CLOSED: { label: "Selesai", tone: "success" },
};

/** Customer mood, always shown as text (not only colour). */
export const SENTIMENT: Record<string, { label: string; tone: Tone }> = {
  NEGATIVE: { label: "Kesal", tone: "danger" },
  NEUTRAL: { label: "Netral", tone: "neutral" },
  POSITIVE: { label: "Puas", tone: "success" },
};

export const PRIORITY: Record<string, { label: string; tone: Tone; rank: number }> = {
  URGENT: { label: "Prioritas mendesak", tone: "danger", rank: 2 },
  HIGH: { label: "Prioritas tinggi", tone: "warning", rank: 1 },
  NORMAL: { label: "Normal", tone: "neutral", rank: 0 },
};

export const TICKET_STATUS: Record<string, { label: string; tone: Tone }> = {
  OPEN: { label: "Terbuka", tone: "danger" },
  IN_PROGRESS: { label: "Diproses", tone: "warning" },
  RESOLVED: { label: "Selesai", tone: "success" },
  CLOSED: { label: "Ditutup", tone: "neutral" },
};

export const TICKET_PRIORITY: Record<string, { label: string; tone: Tone }> = {
  TINGGI: { label: "Tinggi", tone: "danger" },
  SEDANG: { label: "Sedang", tone: "warning" },
  RENDAH: { label: "Rendah", tone: "neutral" },
};

/** Fase 4: technician visit status (order = the visit's normal path). */
export const VISIT_STATUS: Record<string, { label: string; tone: Tone }> = {
  SCHEDULED: { label: "Terjadwal", tone: "neutral" },
  ASSIGNED: { label: "Teknisi ditugaskan", tone: "info" },
  ON_THE_WAY: { label: "Menuju lokasi", tone: "accent" },
  DELAYED: { label: "Terlambat", tone: "warning" },
  ARRIVED: { label: "Tiba di lokasi", tone: "accent" },
  DONE: { label: "Selesai", tone: "success" },
  CANCELLED: { label: "Dibatalkan", tone: "neutral" },
};

/** The visit steps the customer sees, without the side branches (late, cancelled). */
export const VISIT_STEPS = ["SCHEDULED", "ASSIGNED", "ON_THE_WAY", "ARRIVED", "DONE"] as const;

export const VISIT_SLOT: Record<string, string> = {
  PAGI: "Pagi · 08.00–11.00",
  SIANG: "Siang · 11.00–14.00",
  SORE: "Sore · 14.00–17.00",
};

/** Customer's answer after the visit; AUTO_CLOSED = no answer within 24 hours. */
export const VISIT_RESOLUTION: Record<string, { label: string; tone: Tone }> = {
  NORMAL: { label: "Pelanggan: sudah normal", tone: "success" },
  STILL_BROKEN: { label: "Pelanggan: belum normal", tone: "danger" },
  AUTO_CLOSED: { label: "Ditutup otomatis (tanpa jawaban 24 jam)", tone: "neutral" },
};

export const TICKET_CATEGORY: Record<string, string> = {
  GANGGUAN: "Gangguan",
  TAGIHAN: "Tagihan",
  INSTALASI: "Instalasi",
  LAINNYA: "Lainnya",
};

export const CAMPAIGN_STATUS: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draf", tone: "neutral" },
  SCHEDULED: { label: "Terjadwal", tone: "info" },
  SENT: { label: "Terkirim", tone: "success" },
};

export const TEMPLATE_CATEGORY: Record<string, string> = {
  UTILITY: "Pengingat",
  MARKETING: "Penawaran",
};

export const SUBSCRIPTION_STATUS: Record<string, string> = {
  PENDING_INSTALL: "Menunggu pemasangan",
  ACTIVE: "Aktif",
  SUSPENDED: "Ditangguhkan",
  TERMINATED: "Berhenti",
};

export const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = {
  UNPAID: { label: "Belum dibayar", tone: "warning" },
  PAID: { label: "Lunas", tone: "success" },
  OVERDUE: { label: "Terlambat", tone: "danger" },
};

export const LIFECYCLE: Record<string, string> = {
  LEAD: "Calon pelanggan",
  ACTIVE: "Pelanggan aktif",
  INACTIVE: "Pelanggan pasif",
  CHURNED: "Berhenti",
};

export const SENDER_LABEL: Record<string, string> = {
  CUSTOMER: "Pelanggan",
  BOT: "Bot",
  AI: "AI",
  AGENT: "CS",
  SYSTEM: "Sistem",
};

/** Short explanation shown as a tooltip next to the sender label. */
export const SENDER_HINT: Record<string, string> = {
  BOT: "Balasan otomatis dari alur aturan atau template, tanpa AI",
  AI: "Disusun AI (Gemini) dari data pelanggan dan panduan mitra",
  AGENT: "Dibalas langsung oleh petugas CS",
  CUSTOMER: "Pesan dari pelanggan",
};

/** "Bot", "AI", or "CS · <nama>" for one message. */
export function senderLabel(message: { sender: string; payload?: unknown }) {
  if (message.sender === "AGENT") {
    const name = (message.payload as { agentName?: string } | null)?.agentName;
    return `CS · ${name || "Tim CS"}`;
  }
  return SENDER_LABEL[message.sender] ?? message.sender;
}

/** Turn segment rule JSON into readable Indonesian. */
export function describeRules(rules: Record<string, unknown> | null | undefined) {
  if (!rules || typeof rules !== "object") return [];
  const out: string[] = [];
  const r = rules as Partial<Record<"invoiceStatus" | "lifecycleStage", string> & Record<"dueInDays" | "inactiveDays" | "packageSpeedMbpsLt" | "activeMonthsGte", number>>;
  if (r.invoiceStatus) out.push(`Tagihan ${INVOICE_STATUS[r.invoiceStatus]?.label.toLowerCase() ?? r.invoiceStatus}`);
  if (r.dueInDays) out.push(`Jatuh tempo ≤ ${r.dueInDays} hari`);
  if (r.lifecycleStage) out.push(LIFECYCLE[r.lifecycleStage] ?? r.lifecycleStage);
  if (r.inactiveDays) out.push(`Tidak aktif ≥ ${r.inactiveDays} hari`);
  if (r.packageSpeedMbpsLt) out.push(`Paket < ${r.packageSpeedMbpsLt} Mbps`);
  if (r.activeMonthsGte) out.push(`Berlangganan ≥ ${r.activeMonthsGte} bulan`);
  return out;
}

/** Why a conversation went to CS. Free-text reasons (e.g. "Minta CS") are shown as they are. */
export const HANDOFF_REASON: Record<string, string> = {
  PELANGGAN_KESAL: "Pelanggan kesal",
  VERIFIKASI_GAGAL: "Verifikasi ID gagal 3 kali",
};

/** Fase 3: handed off outside CS hours, waiting for the next shift. */
export const QUEUED_NEXT_SHIFT = "Antre shift berikutnya";
export const isQueuedNextShift = (c: { status: string; queuedForNextShift?: boolean }) => c.status === "NEEDS_HUMAN" && !!c.queuedForNextShift;

/** Consent layer 1: proactive service notices (gangguan, maintenance, teknisi). */
export function serviceConsent(customer: { serviceOptIn?: boolean }): { label: string; tone: Tone } {
  return customer.serviceOptIn ? { label: "Bersedia dikabari", tone: "success" } : { label: "Belum setuju", tone: "neutral" };
}

/** Consent layer 2: promotions. An explicit "Berhenti promo" reads differently from never opting in. */
export function promoConsent(customer: { marketingOptIn: boolean; marketingOptOutAt?: string | null }): { label: string; tone: Tone } {
  if (customer.marketingOptIn) return { label: "Bersedia", tone: "success" };
  if (customer.marketingOptOutAt) return { label: "Promo dihentikan", tone: "warning" };
  return { label: "Belum setuju", tone: "neutral" };
}

/** Customer message the backend stored masked: an ID answer or a secret (OTP, card, password). */
export function maskedNote(payload: unknown): string | null {
  const p = (payload && typeof payload === "object" ? payload : {}) as { verification?: boolean; redacted?: string[] };
  if (p.verification) return "Jawaban verifikasi disamarkan";
  if (Array.isArray(p.redacted) && p.redacted.length) return "Data sensitif disamarkan";
  return null;
}

/**
 * A partner name may end in a note in parentheses, like "(demo)". Every screen already marks the data as
 * demo, so interface text shows the bare name; partnerNote() returns the rest for a quiet second line.
 */
export function partnerLabel(name?: string | null): string {
  if (!name) return "";
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;
}

export function partnerNote(name?: string | null): string | undefined {
  const match = name?.match(/\(([^)]*)\)\s*$/);
  if (!match) return undefined;
  const note = match[1].replace(/,?\s*demo\s*$/i, "").trim();
  return note ? note.charAt(0).toUpperCase() + note.slice(1) : undefined;
}

/** Progress 3 Fase 5: outage incident type. */
export const INCIDENT_TYPE: Record<string, string> = {
  UNPLANNED: "Mendadak",
  PLANNED: "Terjadwal",
};

/** Progress 3 Fase 6: where a conversation came from. */
export const CONVERSATION_SOURCE: Record<string, string> = {
  QR_ROUTER: "QR router",
  WEB_WIDGET: "Website",
  APP_LINK: "Aplikasi",
  INVOICE_EMAIL: "Tagihan/email",
  CALL_CENTER: "Call center",
  CAMPAIGN: "Kampanye",
  DIRECT: "Langsung",
};
