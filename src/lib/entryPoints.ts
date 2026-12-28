/**
 * Progress 3 Fase 6: go-to-market entry points. Each opens WhatsApp (here: the simulator) with its own
 * prefilled text; the backend recognises that text without AI and records Conversation.source.
 */
export type EntrySource = "QR_ROUTER" | "WEB_WIDGET" | "APP_LINK" | "INVOICE_EMAIL" | "CALL_CENTER" | "CAMPAIGN" | "DIRECT";

export type EntryPoint = {
  slug: string;
  source: EntrySource;
  label: string;
  /** Where the customer meets it. */
  where: string;
  /** Text the chat opens with. */
  prefill: string;
  /** Example copy printed next to the QR / link. */
  copy: string;
};

/** Demo router code used in the QR link. */
export const DEMO_ROUTER_CODE = "DEMO-RTR-01";

export const ENTRY_POINTS: EntryPoint[] = [
  {
    slug: "qr-router",
    source: "QR_ROUTER",
    label: "QR di router",
    where: "Stiker di bodi router saat pemasangan",
    prefill: `Halo SevaAI, saya scan QR di router ${DEMO_ROUTER_CODE}`,
    copy: "Internet bermasalah? Scan di sini, SevaAI bantu cek langsung lewat WhatsApp, 24 jam.",
  },
  {
    slug: "web-widget",
    source: "WEB_WIDGET",
    label: "Widget website",
    where: "Tombol chat di situs penyedia internet",
    prefill: "Halo SevaAI, saya dari website",
    copy: "Tanya paket, cek cakupan, atau lapor gangguan lewat WhatsApp.",
  },
  {
    slug: "app-link",
    source: "APP_LINK",
    label: "Tautan di aplikasi",
    where: "Menu Bantuan di aplikasi pelanggan",
    prefill: "Halo SevaAI, saya dari aplikasi",
    copy: "Butuh bantuan? Lanjutkan di WhatsApp, riwayat Kakak tetap tersimpan.",
  },
  {
    slug: "invoice-email",
    source: "INVOICE_EMAIL",
    label: "Tagihan & email",
    where: "Tombol di email tagihan bulanan",
    prefill: "Halo SevaAI, saya dari tagihan bulan ini",
    copy: "Ada pertanyaan soal tagihan ini? Chat SevaAI, tanpa antre telepon.",
  },
  {
    slug: "call-center",
    source: "CALL_CENTER",
    label: "Dialihkan dari call center",
    where: "Pesan suara saat antrean telepon penuh",
    prefill: "Halo SevaAI, saya dialihkan dari call center",
    copy: "Antrean telepon sedang penuh. Tekan 1 untuk menerima tautan WhatsApp SevaAI.",
  },
];

/** Every source the simulator can start from ("Masuk dari"). */
export const ENTRY_OPTIONS: Array<{ slug: string; label: string; prefill?: string }> = [
  { slug: "direct", label: "Langsung (tanpa tautan)" },
  ...ENTRY_POINTS.map((e) => ({ slug: e.slug, label: e.label, prefill: e.prefill })),
  { slug: "campaign", label: "Balasan kampanye" },
];

export const entryBySlug = (slug?: string | null) => ENTRY_OPTIONS.find((e) => e.slug === slug) ?? null;

/** Public simulator link for an entry point (what the QR code opens). */
export const entryLink = (origin: string, slug: string) => `${origin.replace(/\/$/, "")}/chat?src=${slug}`;
