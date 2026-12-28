"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Button, Card } from "@heroui/react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
  type ScriptableContext,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  BellRing,
  Headset,
  Info,
  RadioTower,
  SmilePlus,
  ThumbsUp,
  MessagesSquare,
  RefreshCw,
  Sparkles,
  Target,
  TicketCheck,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage, isAbort } from "@/lib/api";
import { clock, numberFormat, shortDate } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import { AnimatedNumber, SegmentedControl, SpotlightCard, Stagger, StaggerItem } from "@/components/ui/motion";
import { ErrorBanner } from "@/components/ui/States";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, LineElement, PointElement, Filler, Tooltip);

type DailyPoint = { date: string; customer: number; ai: number; automated: number; agent: number };

type DashboardMetrics = {
  period: number;
  acquire: { leads: number; subscriptions: number; activeSubscriptions?: number; conversionRate: number };
  serve: {
    conversations?: number;
    handoffs?: number;
    ticketsOpen: number;
    aiPercent: number;
    totalMessages?: number;
    replies?: number;
    aiMessages: number;
    botMessages?: number;
    agentMessages?: number;
    sentiment?: { negativeStart: number; improved: number; improvedPercent: number | null };
    satisfaction?: { answered: number; helped: number; helpedPercent: number | null };
    highPriority?: number;
    upsetHandoffs?: number;
  };
  /** Active AI provider (backend AI_PROVIDER): Gemini now, Meta Business Agent from Hackathon Day. */
  ai?: { provider: "gemini" | "mba"; label: string; available: boolean };
  proactive?: {
    activeIncidents: number;
    resolvedIncidents: number;
    notified: number;
    notifiedBeforeReport: number;
    avoidedReportsEstimate: number;
    followUpSent: number;
    followUpOk: number;
    followUpDown: number;
    followUpNoAnswer: number;
  };
  retain: { recipients: number; converted?: number; conversionRate: number };
  daily?: DailyPoint[];
};

type Period = "7" | "30" | "90";

const C = {
  ink: "#092c35",
  accent: "#147d70",
  mint: "#8fe4cc",
  serve: "#97a1a3",
  retain: "#97a1a3",
  amber: "#d29a55",
  grid: "#eef0f0",
  tick: "#8b9597",
};

const tooltip = {
  backgroundColor: "rgba(23,36,38,0.94)",
  padding: 10,
  cornerRadius: 8,
  boxPadding: 6,
  usePointStyle: true,
  titleFont: { family: "Inter", weight: 600 as const, size: 12 },
  bodyFont: { family: "Inter", size: 12 },
};

function verticalGradient(color: string, from = 0.28) {
  return (context: ScriptableContext<"line">) => {
    const { ctx, chartArea } = context.chart;
    if (!chartArea) return "transparent";
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, `${color}${Math.round(from * 255).toString(16).padStart(2, "0")}`);
    gradient.addColorStop(1, `${color}00`);
    return gradient;
  };
}

function KpiCard({
  label,
  value,
  suffix,
  icon,
  footer,
  tone = "accent",
}: {
  label: string;
  value: number | null;
  suffix?: string;
  icon: React.ReactNode;
  footer: React.ReactNode;
  tone?: "accent" | "serve" | "retain" | "amber";
}) {
  void icon;
  void tone;
  return (
    <SpotlightCard className="h-full">
      <div className="p-4 sm:p-5">
        <p className="text-sm text-text-secondary">{label}</p>
        <p className="mt-3 font-heading text-[32px] font-medium leading-none tracking-tight text-text-primary">
          <AnimatedNumber value={value} suffix={suffix} />
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-text-secondary">
          {footer}
        </div>
      </div>
    </SpotlightCard>
  );
}

function Meter({ label, value, max, color, hint }: { label: string; value: number; max: number; color: string; hint?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-text-secondary">{label}</span>
        <span className="font-medium tabular-nums text-text-primary">
          {numberFormat.format(value)}
          {hint && <span className="ml-1 text-xs font-medium text-text-secondary">{hint}</span>}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}

/** Accessible tooltip: shows on hover and on keyboard focus, read by screen readers via aria-describedby. */
function InfoTip({ id, text }: { id: string; text: string }) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-describedby={id}
        aria-label="Cara hitung"
        className="grid size-5 place-items-center rounded-full text-text-secondary outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Info className="size-3.5" />
      </button>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 w-64 rounded-lg bg-ink px-3 py-2 text-xs font-normal leading-5 text-white opacity-0 shadow-lg transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

// Icons take the text role; tone only survives as a slightly different ink for meaning.
const statTone = {
  neutral: "text-text-secondary",
  success: "text-text-secondary",
  warning: "text-text-secondary",
  danger: "text-text-secondary",
  accent: "text-text-secondary",
};

function StatBlock({
  icon,
  label,
  value,
  suffix,
  detail,
  tone = "neutral",
  extra,
}: {
  icon: React.ReactNode;
  label: React.ReactNode;
  value: number | null;
  suffix?: string;
  detail: React.ReactNode;
  tone?: keyof typeof statTone;
  extra?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex items-center gap-2">
        <span className={`shrink-0 ${statTone[tone]}`}>{icon}</span>
        <p className="min-w-0 flex-1 text-xs font-medium text-text-secondary">{label}</p>
        {extra}
      </div>
      <p className="mt-3 font-heading text-2xl font-medium leading-none tracking-tight text-text-primary">
        <AnimatedNumber value={value} suffix={suffix} />
      </p>
      <p className="mt-1.5 text-xs leading-5 text-text-secondary">{detail}</p>
    </div>
  );
}

function ChartPlaceholder({ loading, text }: { loading: boolean; text: string }) {
  return (
    <div className={`grid h-full place-items-center rounded-xl ${loading ? "shimmer-bg" : "bg-surface-secondary"}`}>
      {!loading && <p className="max-w-xs px-4 text-center text-sm leading-6 text-text-secondary">{text}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const { partnerId, partners, loading: partnersLoading, error: partnerError, reload: reloadPartners } = usePartner();
  const [period, setPeriod] = useState<Period>("30");
  const [metrics, setMetrics] = useState<{ key: string; data: DashboardMetrics; at: Date } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const key = `${partnerId}:${period}`;
  const data = metrics?.key === key ? metrics.data : null;
  const loading = partnersLoading || (Boolean(partnerId) && !data && !error);

  const load = useCallback(
    (signal?: AbortSignal) => {
      if (!partnerId) return;
      api<DashboardMetrics>(`/api/metrics?partnerId=${encodeURIComponent(partnerId)}&period=${period}`, { signal })
        .then((next) => {
          setMetrics({ key: `${partnerId}:${period}`, data: next, at: new Date() });
          setError(null);
        })
        .catch((cause) => {
          if (!isAbort(cause)) setError(errorMessage(cause, "Metrik belum dapat dimuat."));
        })
        .finally(() => setRefreshing(false));
    },
    [partnerId, period],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useInterval(() => load(), 30000);

  const refresh = () => {
    setRefreshing(true);
    load();
  };

  const partnerName = partners.find((p) => p.id === partnerId)?.name;
  const daily = useMemo(() => data?.daily ?? [], [data]);
  const aiPercent = data ? Math.min(100, Math.max(0, data.serve.aiPercent)) : 0;
  const replies = data?.serve.replies ?? 0;
  const botPercent = replies ? Math.round(((data?.serve.botMessages ?? 0) / replies) * 100) : 0;
  const agentPercent = replies ? Math.max(0, 100 - aiPercent - botPercent) : 0;
  const sentiment = data?.serve.sentiment;
  const csat = data?.serve.satisfaction;
  const pro = data?.proactive;

  const lineData = useMemo(
    () => ({
      labels: daily.map((d) => shortDate(d.date)),
      datasets: [
        {
          label: "Pesan pelanggan",
          data: daily.map((d) => d.customer),
          borderColor: C.ink,
          backgroundColor: "transparent",
          fill: false,
          cubicInterpolationMode: "monotone" as const,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: C.ink,
          pointHoverBorderColor: "#fff",
          pointHoverBorderWidth: 2,
        },
        {
          label: "Dijawab AI",
          data: daily.map((d) => d.ai),
          borderColor: C.accent,
          backgroundColor: verticalGradient(C.accent, 0.16),
          fill: true,
          cubicInterpolationMode: "monotone" as const,
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: C.accent,
          pointHoverBorderColor: "#fff",
          pointHoverBorderWidth: 2,
        },
        {
          label: "Bot (alur)",
          data: daily.map((d) => d.automated),
          borderColor: C.serve,
          backgroundColor: "transparent",
          borderDash: [5, 5],
          cubicInterpolationMode: "monotone" as const,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
        },
        {
          label: "Balasan CS",
          data: daily.map((d) => d.agent),
          borderColor: C.amber,
          backgroundColor: "transparent",
          cubicInterpolationMode: "monotone" as const,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
        },
      ],
    }),
    [daily],
  );

  const lineOptions: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    animation: { duration: 900, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: C.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: period === "7" ? 7 : 8, font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: C.grid },
        border: { display: false },
        ticks: { color: C.tick, precision: 0, maxTicksLimit: 5, font: { size: 11 }, padding: 8 },
      },
    },
  };

  const hasTrend = daily.some((d) => d.customer + d.ai + d.automated + d.agent > 0);

  const funnelData = useMemo(
    () => ({
      labels: ["Lead baru", "Berlangganan", "Aktif"],
      datasets: [
        {
          data: data ? [data.acquire.leads, data.acquire.subscriptions, data.acquire.activeSubscriptions ?? 0] : [],
          backgroundColor: ["#cfd5d6", "#97a1a3", C.accent],
          hoverBackgroundColor: ["#c2c9ca", "#899395", "#0f6a5e"],
          borderRadius: 4,
          borderSkipped: false as const,
          barThickness: 16,
        },
      ],
    }),
    [data],
  );

  const funnelOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: "y",
    animation: { duration: 900, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip },
    scales: {
      x: { beginAtZero: true, grid: { color: C.grid }, border: { display: false }, ticks: { color: C.tick, precision: 0, font: { size: 11 } } },
      y: { grid: { display: false }, border: { display: false }, ticks: { color: "#5f6b6d", font: { family: "Inter", weight: 500, size: 12 } } },
    },
  };

  const doughnutData = {
    labels: replies ? ["Dijawab AI", "Bot tanpa AI", "CS"] : ["Belum ada balasan"],
    datasets: [
      {
        data: replies ? [aiPercent, botPercent, agentPercent] : [100],
        backgroundColor: replies ? [C.accent, C.serve, C.amber] : ["#eceff0"],
        hoverBackgroundColor: replies ? ["#0f6a5e", "#899395", "#c48b45"] : ["#e2e6e6"],
        borderWidth: replies ? 2 : 0,
        borderColor: "#ffffff",
        borderRadius: 0,
      },
    ],
  };

  const doughnutOptions: ChartOptions<"doughnut"> = {
    cutout: "80%",
    animation: { animateRotate: true, duration: 1100, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip: { ...tooltip, callbacks: { label: (item) => ` ${item.label}: ${item.parsed}%` } } },
  };

  const periodLabel = `${period} hari terakhir`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={partnerName ? `Ringkasan · ${partnerName}` : "Ringkasan operasional"}
        title="Dashboard"
        description="Pantau akuisisi, layanan, dan retensi pelanggan dalam satu tampilan. Data diperbarui otomatis tiap 30 detik."
        actions={
          <>
            <SegmentedControl<Period>
              id="period"
              ariaLabel="Periode metrik"
              value={period}
              onChange={setPeriod}
              options={[
                { value: "7", label: "7 hari" },
                { value: "30", label: "30 hari" },
                { value: "90", label: "90 hari" },
              ]}
            />
            <Button variant="secondary" size="sm" onPress={refresh} isDisabled={!partnerId || refreshing} className="h-10">
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{metrics?.at ? `Diperbarui ${clock(metrics.at)}` : "Perbarui"}</span>
            </Button>
          </>
        }
      />

      {(partnerError || error) && (
        <ErrorBanner
          message={partnerError || error || ""}
          onRetry={partnerError ? reloadPartners : refresh}
        />
      )}

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <KpiCard
            label="Lead baru"
            value={data ? data.acquire.leads : null}
            icon={<UserPlus className="size-4" />}
            footer={<><Pill tone="accent" size="xs">Dapatkan</Pill> {periodLabel}</>}
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Langganan aktif"
            value={data ? data.acquire.conversionRate : null}
            suffix="%"
            icon={<TrendingUp className="size-4" />}
            footer={
              <>
                <span className="font-semibold text-text-primary">{data ? numberFormat.format(data.acquire.activeSubscriptions ?? 0) : "—"}</span>
                dari {data ? numberFormat.format(data.acquire.subscriptions) : "—"} langganan
              </>
            }
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Dijawab AI"
            value={data ? aiPercent : null}
            suffix="%"
            tone="serve"
            icon={<Sparkles className="size-4" />}
            footer={
              <>
                <span className="font-semibold text-text-primary">{data ? numberFormat.format(data.serve.aiMessages) : "—"}</span>
                balasan AI ·
                <span className="font-semibold text-text-primary">{data ? numberFormat.format(data.serve.botMessages ?? 0) : "—"}</span>
                bot tanpa AI
              </>
            }
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Tiket terbuka"
            value={data ? data.serve.ticketsOpen : null}
            tone="amber"
            icon={<TicketCheck className="size-4" />}
            footer={
              data ? (
                data.serve.ticketsOpen > 0 ? <Pill tone="warning" size="xs" dot pulse>Perlu perhatian</Pill> : <Pill tone="success" size="xs" dot>Semua tertangani</Pill>
              ) : (
                "Menunggu data"
              )
            }
          />
        </StaggerItem>
      </Stagger>

      <section className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Card className="border border-border p-0 shadow-soft">
          <div className="flex h-full flex-col p-5 md:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-text-secondary">Aktivitas percakapan</p>
                <h2 className="mt-1.5 font-heading text-lg font-semibold text-text-primary">Tren pesan harian</h2>
                <p className="mt-0.5 text-sm text-text-secondary">Siapa yang menjawab pelanggan setiap hari.</p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-text-secondary">
                {[
                  ["Pelanggan", C.ink],
                  ["AI", C.accent],
                  ["Bot", C.serve],
                  ["CS", C.amber],
                ].map(([label, color]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <i className="size-2 rounded-full" style={{ background: color }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative h-[260px] flex-1 sm:min-h-[300px]">
              {data && hasTrend ? (
                <Line data={lineData} options={lineOptions} aria-label="Grafik tren pesan harian" role="img" />
              ) : (
                <ChartPlaceholder loading={loading} text="Belum ada pesan pada periode ini. Coba kirim pesan dari Simulator." />
              )}
            </div>
          </div>
        </Card>

        <Card className="border border-border p-0 shadow-soft">
          <div className="flex h-full flex-col p-5 md:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-text-secondary">Efisiensi AI</p>
              {data?.ai && (
                <span className="flex items-center gap-1.5 text-xs text-text-secondary" title="Penyedia AI yang sedang menjawab pelanggan">
                  <i className={`size-1.5 rounded-full ${data.ai.available ? "bg-success-fg" : "bg-text-secondary/50"}`} />
                  {data.ai.label}
                  {!data.ai.available && " · belum aktif"}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 font-heading text-lg font-semibold text-text-primary">Siapa yang membalas</h2>
            <p className="mt-0.5 text-sm text-text-secondary">Dari seluruh balasan ke pelanggan dalam {periodLabel}. Alur bot dan template tidak memakai kuota AI.</p>
            <div className="relative mx-auto mt-5 size-48">
              {data ? (
                <Doughnut data={doughnutData} options={doughnutOptions} aria-label="Grafik porsi jawaban AI" role="img" />
              ) : (
                <div className={`size-full rounded-full ${loading ? "shimmer-bg" : "bg-surface-tertiary"}`} />
              )}
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="font-heading text-4xl font-semibold tracking-tight text-text-primary">
                    <AnimatedNumber value={data ? aiPercent : null} suffix="%" />
                  </p>
                  <p className="mt-1 text-xs font-medium text-text-secondary">oleh AI</p>
                </div>
              </div>
            </div>
            <div className="mt-auto grid grid-cols-3 gap-2 pt-6">
              <div className="rounded-xl border border-border p-3">
                <p className="flex items-center gap-1.5 text-xs text-text-secondary"><i className="size-2 rounded-full" style={{ background: C.accent }} /> AI</p>
                <p className="mt-1 font-heading text-xl font-medium tabular-nums text-text-primary"><AnimatedNumber value={data?.serve.aiMessages ?? null} /></p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="flex items-center gap-1.5 text-xs text-text-secondary"><i className="size-2 rounded-full" style={{ background: C.serve }} /> Bot tanpa AI</p>
                <p className="mt-1 font-heading text-xl font-medium tabular-nums text-text-primary"><AnimatedNumber value={data?.serve.botMessages ?? null} /></p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="flex items-center gap-1.5 text-xs text-text-secondary"><i className="size-2 rounded-full" style={{ background: C.amber }} /> CS</p>
                <p className="mt-1 font-heading text-xl font-medium tabular-nums text-text-primary"><AnimatedNumber value={data?.serve.agentMessages ?? null} /></p>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-text-secondary">
              <MessagesSquare className="size-3.5" />
              {data ? `${numberFormat.format(replies)} balasan dari ${numberFormat.format(data.serve.totalMessages ?? 0)} pesan` : "Menunggu data"}
            </p>
          </div>
        </Card>
      </section>

      <Stagger className="grid gap-5 lg:grid-cols-3">
        <StaggerItem>
          <Card className="h-full border border-border p-0 shadow-soft">
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between">
                <Pill tone="accent" dot>Dapatkan</Pill>
                <Target className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-base font-semibold">Corong akuisisi</h3>
              <p className="text-sm text-text-secondary">Dari lead hingga pelanggan aktif.</p>
              <div className="mt-4 h-[150px]">
                {data ? <Bar data={funnelData} options={funnelOptions} aria-label="Grafik corong akuisisi" role="img" /> : <ChartPlaceholder loading={loading} text="Belum ada data akuisisi." />}
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full border border-border p-0 shadow-soft">
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between">
                <Pill tone="serve" dot>Layani</Pill>
                <Headset className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-base font-semibold">Beban layanan</h3>
              <p className="text-sm text-text-secondary">Percakapan baru dan yang butuh CS.</p>
              <div className="mt-5 space-y-4">
                <Meter label="Percakapan baru" value={data?.serve.conversations ?? 0} max={data?.serve.conversations ?? 0} color={C.serve} />
                <Meter
                  label="Diserahkan ke CS"
                  value={data?.serve.handoffs ?? 0}
                  max={data?.serve.conversations ?? 0}
                  color={C.amber}
                  hint={data?.serve.conversations ? `(${Math.round(((data.serve.handoffs ?? 0) / data.serve.conversations) * 100)}%)` : undefined}
                />
                <Meter label="Tiket terbuka" value={data?.serve.ticketsOpen ?? 0} max={Math.max(data?.serve.ticketsOpen ?? 0, data?.serve.conversations ?? 0)} color="#d9634f" />
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full border border-border p-0 shadow-soft">
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between">
                <Pill tone="retain" dot>Pertahankan</Pill>
                <Users className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-base font-semibold">Hasil kampanye</h3>
              <p className="text-sm text-text-secondary">Penerima yang membalas dan berkonversi.</p>
              <div className="mt-4 flex items-end gap-2">
                <p className="font-heading text-4xl font-medium tracking-tight text-text-primary">
                  <AnimatedNumber value={data ? data.retain.conversionRate : null} suffix="%" />
                </p>
                <p className="pb-1.5 text-xs text-text-secondary">tingkat konversi</p>
              </div>
              <div className="mt-4 space-y-4">
                <Meter label="Penerima" value={data?.retain.recipients ?? 0} max={data?.retain.recipients ?? 0} color={C.retain} />
                <Meter label="Berkonversi" value={data?.retain.converted ?? 0} max={data?.retain.recipients ?? 0} color={C.accent} />
              </div>
            </div>
          </Card>
        </StaggerItem>
      </Stagger>

      <Stagger className="grid gap-5 lg:grid-cols-2">
        <StaggerItem>
          <Card className="h-full border border-border p-0 shadow-soft">
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between">
                <Pill tone="serve" dot>Layani</Pill>
                <SmilePlus className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-base font-semibold">Kualitas layanan</h3>
              <p className="text-sm text-text-secondary">Perasaan pelanggan sebelum dan sesudah dibantu, untuk percakapan dalam {periodLabel}.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <StatBlock
                  icon={<SmilePlus className="size-3.5" />}
                  tone="success"
                  label="Sentimen membaik"
                  value={sentiment?.improvedPercent ?? null}
                  suffix="%"
                  detail={
                    sentiment?.negativeStart
                      ? `${sentiment.improved} dari ${sentiment.negativeStart} percakapan yang diawali kesal berakhir netral/puas`
                      : "Belum ada percakapan yang diawali kesal"
                  }
                />
                <StatBlock
                  icon={<ThumbsUp className="size-3.5" />}
                  tone="accent"
                  label="Terbantu"
                  value={csat?.helpedPercent ?? null}
                  suffix="%"
                  detail={csat?.answered ? `${csat.helped} dari ${csat.answered} jawaban pertanyaan kepuasan` : "Belum ada jawaban pertanyaan kepuasan"}
                />
                <StatBlock
                  icon={<TrendingUp className="size-3.5" />}
                  tone="warning"
                  label="Prioritas tinggi"
                  value={data ? data.serve.highPriority ?? 0 : null}
                  detail="Percakapan berprioritas tinggi atau mendesak"
                />
                <StatBlock
                  icon={<Headset className="size-3.5" />}
                  tone="danger"
                  label="Diserahkan karena kesal"
                  value={data ? data.serve.upsetHandoffs ?? 0 : null}
                  detail="Diserahkan otomatis ke CS karena pelanggan kesal"
                />
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full border border-border p-0 shadow-soft">
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between">
                <Pill tone="warning" dot>Proaktif</Pill>
                <RadioTower className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-base font-semibold">Gangguan area</h3>
              <p className="text-sm text-text-secondary">
                {pro ? `${pro.activeIncidents} insiden aktif · ${pro.resolvedIncidents} selesai dalam ${periodLabel}` : "Insiden aktif dan selesai."}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <StatBlock
                  icon={<BellRing className="size-3.5" />}
                  tone="accent"
                  label="Diberi tahu sebelum melapor"
                  value={pro ? pro.notifiedBeforeReport : null}
                  detail={pro ? `dari ${pro.notified} pelanggan terdampak yang diberi tahu` : "Menunggu data"}
                />
                <StatBlock
                  icon={<TicketCheck className="size-3.5" />}
                  tone="success"
                  label={
                    <>
                      Laporan tak perlu dibuat <span className="font-semibold text-warning-fg">(perkiraan)</span>
                    </>
                  }
                  extra={
                    <InfoTip
                      id="avoided-reports-tip"
                      text="Perkiraan: pelanggan yang diberi tahu sebelum melapor, lalu tidak membuat tiket atau pesan laporan gangguan sejak pemberitahuan sampai insiden pulih. Belum tentu semuanya akan melapor tanpa pemberitahuan."
                    />
                  }
                  value={pro ? pro.avoidedReportsEstimate : null}
                  detail="Pelanggan terdampak yang tidak perlu menghubungi CS"
                />
              </div>
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-text-secondary">Hasil follow-up setelah pulih</p>
                {pro && pro.followUpSent > 0 ? (
                  <div className="space-y-3">
                    <Meter label="Sudah lancar" value={pro.followUpOk} max={pro.followUpSent} color={C.accent} />
                    <Meter label="Masih bermasalah" value={pro.followUpDown} max={pro.followUpSent} color="#d9634f" />
                    <Meter label="Belum menjawab" value={pro.followUpNoAnswer} max={pro.followUpSent} color={C.tick} />
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">Belum ada follow-up pada periode ini.</p>
                )}
              </div>
            </div>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
