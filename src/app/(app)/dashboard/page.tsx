"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
  ArrowUpRight,
  BellRing,
  Bot,
  Headset,
  Info,
  MessagesSquare,
  RadioTower,
  RefreshCw,
  SmilePlus,
  Sparkles,
  Target,
  ThumbsUp,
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
  ink: "#0b2228",
  accent: "#0f766e",
  mint: "#6ee7c8",
  serve: "#1d4ed8",
  retain: "#7e22ce",
  amber: "#d97706",
  grid: "#e8eeed",
  tick: "#64787b",
};

const tooltip = {
  backgroundColor: "rgba(11,34,40,0.95)",
  padding: 10,
  cornerRadius: 10,
  boxPadding: 5,
  usePointStyle: true,
  titleFont: { family: "Inter", weight: 600 as const, size: 12 },
  bodyFont: { family: "Inter", size: 12 },
};

function verticalGradient(color: string, from = 0.2) {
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
  tone = "neutral",
  attention = false,
  href,
}: {
  label: string;
  value: number | null;
  suffix?: string;
  icon: React.ReactNode;
  footer: React.ReactNode;
  tone?: "accent" | "serve" | "amber" | "neutral";
  attention?: boolean;
  href?: string;
}) {
  const iconTone = {
    neutral: "bg-surface-secondary text-text-secondary",
    accent: "bg-accent-soft text-accent",
    serve: "bg-stage-serve-bg text-stage-serve-fg",
    amber: "bg-warning-bg text-warning-fg",
  }[tone];

  const cardBody = (
    <div className={`p-4 sm:p-5 ${attention ? "border-l-[3px] border-l-[var(--warning)]" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-text-secondary">{label}</p>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${iconTone}`}>{icon}</span>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="font-heading text-[28px] font-semibold leading-none tracking-tight text-text-primary sm:text-[32px]">
          <AnimatedNumber value={value} suffix={suffix} />
        </p>
        {href && <ArrowUpRight className="size-4 text-text-secondary/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />}
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3 text-xs text-text-secondary">
        {footer}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="group block h-full outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[14px]">
        <SpotlightCard className={`h-full ${attention ? "border-warning-fg/25 bg-[#fffcf8]" : ""}`}>
          {cardBody}
        </SpotlightCard>
      </Link>
    );
  }

  return (
    <SpotlightCard className={`h-full ${attention ? "border-warning-fg/25 bg-[#fffcf8]" : ""}`}>
      {cardBody}
    </SpotlightCard>
  );
}

function Meter({ label, value, max, color, hint }: { label: string; value: number; max: number; color: string; hint?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-text-secondary">{label}</span>
        <span className="font-semibold tabular-nums text-text-primary">
          {numberFormat.format(value)}
          {hint && <span className="ml-1 text-xs font-normal text-text-secondary">{hint}</span>}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}

/** Accessible tooltip that adapts alignment so it never clips off the left edge on narrow screens. */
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
        className="pointer-events-none fixed inset-x-4 bottom-4 z-30 rounded-xl bg-ink px-3.5 py-2.5 text-xs font-normal leading-5 text-white opacity-0 shadow-lg transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 sm:absolute sm:inset-x-auto sm:bottom-full sm:right-0 sm:mb-2 sm:w-64"
      >
        {text}
      </span>
    </span>
  );
}

const statTone = {
  neutral: "bg-surface-secondary text-text-secondary",
  success: "bg-success-bg text-success-fg",
  warning: "bg-warning-bg text-warning-fg",
  danger: "bg-danger-bg text-danger-fg",
  accent: "bg-accent-soft text-accent-strong",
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
    <div className="rounded-xl border border-border bg-canvas/60 p-3.5">
      <div className="flex items-center gap-2">
        <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${statTone[tone]}`}>{icon}</span>
        <p className="min-w-0 flex-1 text-xs font-medium text-text-secondary">{label}</p>
        {extra}
      </div>
      <p className="mt-2.5 font-heading text-2xl font-semibold leading-none tracking-tight text-text-primary">
        <AnimatedNumber value={value} suffix={suffix} />
      </p>
      <p className="mt-1.5 text-xs leading-4 text-text-secondary">{detail}</p>
    </div>
  );
}

function ChartPlaceholder({ loading, text }: { loading: boolean; text: string }) {
  return (
    <div className={`grid h-full place-items-center rounded-xl ${loading ? "shimmer-bg" : "dot-grid border border-dashed border-border bg-surface-secondary/60"}`}>
      {!loading && <p className="max-w-xs px-4 text-center text-sm leading-5 text-text-secondary">{text}</p>}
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
          backgroundColor: verticalGradient(C.ink, 0.08),
          fill: true,
          tension: 0.36,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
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
          tension: 0.36,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: C.accent,
          pointHoverBorderColor: "#fff",
          pointHoverBorderWidth: 2,
        },
        {
          label: "Bot (alur)",
          data: daily.map((d) => d.automated),
          borderColor: C.serve,
          backgroundColor: "transparent",
          borderDash: [4, 4],
          tension: 0.36,
          borderWidth: 1.75,
          pointRadius: 0,
          pointHoverRadius: 4,
        },
        {
          label: "Balasan CS",
          data: daily.map((d) => d.agent),
          borderColor: C.amber,
          backgroundColor: "transparent",
          tension: 0.36,
          borderWidth: 1.75,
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
    animation: { duration: 700, easing: "easeOutQuart" },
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
        ticks: { color: C.tick, precision: 0, font: { size: 11 }, padding: 8 },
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
          backgroundColor: ["#99e2d2", "#14b8a6", C.accent],
          hoverBackgroundColor: ["#6ee7c8", "#0d9488", "#0d5a52"],
          borderRadius: 6,
          borderSkipped: false as const,
          barThickness: 20,
        },
      ],
    }),
    [data],
  );

  const funnelOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: "y",
    animation: { duration: 700, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip },
    scales: {
      x: { beginAtZero: true, grid: { color: C.grid }, border: { display: false }, ticks: { color: C.tick, precision: 0, font: { size: 11 } } },
      y: { grid: { display: false }, border: { display: false }, ticks: { color: "#3b5255", font: { family: "Inter", weight: 500, size: 12 } } },
    },
  };

  const doughnutData = {
    labels: replies ? ["Dijawab AI", "Bot tanpa AI", "CS"] : ["Belum ada balasan"],
    datasets: [
      {
        data: replies ? [aiPercent, botPercent, agentPercent] : [100],
        backgroundColor: replies ? [C.accent, C.serve, C.amber] : ["#e8eeed"],
        hoverBackgroundColor: replies ? ["#0d5a52", "#1e40af", "#b45309"] : ["#dfe6e5"],
        borderWidth: 0,
        borderRadius: replies ? 4 : 0,
        spacing: replies ? 2 : 0,
      },
    ],
  };

  const doughnutOptions: ChartOptions<"doughnut"> = {
    cutout: "78%",
    animation: { animateRotate: true, duration: 850, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip: { ...tooltip, callbacks: { label: (item) => ` ${item.label}: ${item.parsed}%` } } },
  };

  const periodLabel = `${period} hari terakhir`;
  const hasOpenTickets = (data?.serve.ticketsOpen ?? 0) > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={partnerName ? `Ringkasan · ${partnerName}` : "Ringkasan operasional"}
        title="Dashboard"
        description="Pantau akuisisi, layanan, dan retensi pelanggan. Data diperbarui otomatis tiap 30 detik."
        actions={
          <>
            <SegmentedControl<Period>
              id="period"
              size="sm"
              ariaLabel="Periode metrik"
              value={period}
              onChange={setPeriod}
              options={[
                { value: "7", label: "7 hari" },
                { value: "30", label: "30 hari" },
                { value: "90", label: "90 hari" },
              ]}
            />
            <Button variant="secondary" size="sm" onPress={refresh} isDisabled={!partnerId || refreshing} className="h-9 rounded-[10px]">
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline tabular-nums">{metrics?.at ? `Diperbarui ${clock(metrics.at)}` : "Perbarui"}</span>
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

      {/* Compact operational alert strip when live issues require action */}
      {data && ((pro?.activeIncidents ?? 0) > 0 || (data.serve.ticketsOpen ?? 0) > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-fg/20 bg-[#fffaf2] px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-text-primary">
            {(pro?.activeIncidents ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-[var(--danger)] animate-pulse" />
                <strong className="tabular-nums">{pro?.activeIncidents}</strong> insiden gangguan area aktif
              </span>
            )}
            {data.serve.ticketsOpen > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-[var(--warning)]" />
                <strong className="tabular-nums">{data.serve.ticketsOpen}</strong> tiket menunggu penyelesaian
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 font-semibold">
            {(pro?.activeIncidents ?? 0) > 0 && (
              <Link href="/outages" className="text-danger-fg hover:underline">
                Kelola gangguan →
              </Link>
            )}
            {data.serve.ticketsOpen > 0 && (
              <Link href="/tickets" className="text-warning-fg hover:underline">
                Lihat tiket →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Primary KPI strip */}
      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <KpiCard
            label="Tiket terbuka"
            value={data ? data.serve.ticketsOpen : null}
            tone={hasOpenTickets ? "amber" : "neutral"}
            attention={hasOpenTickets}
            href="/tickets"
            icon={<TicketCheck className="size-4" />}
            footer={
              data ? (
                hasOpenTickets ? (
                  <Pill tone="warning" size="xs" dot pulse>Perlu perhatian</Pill>
                ) : (
                  <Pill tone="success" size="xs" dot>Semua tertangani</Pill>
                )
              ) : (
                "Menunggu data"
              )
            }
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Dijawab AI"
            value={data ? aiPercent : null}
            suffix="%"
            tone="accent"
            icon={<Sparkles className="size-4" />}
            footer={
              <>
                <span className="font-semibold tabular-nums text-text-primary">{data ? numberFormat.format(data.serve.aiMessages) : "—"}</span>
                AI ·
                <span className="font-semibold tabular-nums text-text-primary">{data ? numberFormat.format(data.serve.botMessages ?? 0) : "—"}</span>
                bot alur
              </>
            }
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Lead baru"
            value={data ? data.acquire.leads : null}
            tone="serve"
            icon={<UserPlus className="size-4" />}
            footer={<><span>{periodLabel}</span></>}
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Konversi langganan"
            value={data ? data.acquire.conversionRate : null}
            suffix="%"
            tone="accent"
            icon={<TrendingUp className="size-4" />}
            footer={
              <>
                <span className="font-semibold tabular-nums text-text-primary">{data ? numberFormat.format(data.acquire.activeSubscriptions ?? 0) : "—"}</span>
                aktif dari {data ? numberFormat.format(data.acquire.subscriptions) : "—"} langganan
              </>
            }
          />
        </StaggerItem>
      </Stagger>

      {/* Main charts */}
      <section className="grid gap-4 xl:grid-cols-[1.65fr_1fr]">
        <Card className="rounded-[14px] border border-border bg-surface shadow-soft">
          <div className="p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-[15px] font-semibold text-text-primary">Tren pesan harian</h2>
                <p className="mt-0.5 text-xs text-text-secondary">Distribusi penjawab percakapan pelanggan setiap hari.</p>
              </div>
              <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-text-secondary">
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
            <div className="relative h-[240px] sm:h-[272px]">
              {data && hasTrend ? (
                <Line data={lineData} options={lineOptions} aria-label="Grafik tren pesan harian" role="img" />
              ) : (
                <ChartPlaceholder loading={loading} text="Belum ada pesan pada periode ini. Coba kirim pesan dari Simulator." />
              )}
            </div>
          </div>
        </Card>

        <Card className="rounded-[14px] border border-border bg-surface shadow-soft">
          <div className="flex h-full flex-col p-5">
            <div>
              <h2 className="font-heading text-[15px] font-semibold text-text-primary">Efisiensi AI</h2>
              <p className="mt-0.5 text-xs text-text-secondary">Porsi seluruh balasan dalam {periodLabel}. Alur bot tidak memakai kuota AI.</p>
            </div>
            <div className="relative mx-auto mt-4 size-44">
              {data ? (
                <Doughnut data={doughnutData} options={doughnutOptions} aria-label="Grafik porsi jawaban AI" role="img" />
              ) : (
                <div className={`size-full rounded-full ${loading ? "shimmer-bg" : "bg-surface-secondary"}`} />
              )}
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="font-heading text-3xl font-semibold tracking-tight text-text-primary">
                    <AnimatedNumber value={data ? aiPercent : null} suffix="%" />
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-text-secondary">oleh AI</p>
                </div>
              </div>
            </div>
            <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
              <div className="rounded-xl border border-accent/15 bg-accent-soft/60 p-2.5">
                <p className="flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-accent-strong">
                  <Sparkles className="size-3 shrink-0" /> AI
                </p>
                <p className="mt-1 font-heading text-lg font-semibold leading-none text-accent-strong">
                  <AnimatedNumber value={data?.serve.aiMessages ?? null} />
                </p>
              </div>
              <div className="rounded-xl border border-stage-serve-fg/15 bg-stage-serve-bg p-2.5" title="Balasan otomatis alur bot tanpa kuota AI">
                <p className="flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-stage-serve-fg">
                  <Bot className="size-3 shrink-0" /> Bot
                </p>
                <p className="mt-1 font-heading text-lg font-semibold leading-none text-stage-serve-fg">
                  <AnimatedNumber value={data?.serve.botMessages ?? null} />
                </p>
              </div>
              <div className="rounded-xl border border-warning-fg/15 bg-warning-bg p-2.5">
                <p className="flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-warning-fg">
                  <Headset className="size-3 shrink-0" /> CS
                </p>
                <p className="mt-1 font-heading text-lg font-semibold leading-none text-warning-fg">
                  <AnimatedNumber value={data?.serve.agentMessages ?? null} />
                </p>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs tabular-nums text-text-secondary">
              <MessagesSquare className="size-3.5 shrink-0" />
              {data ? `${numberFormat.format(replies)} balasan dari ${numberFormat.format(data.serve.totalMessages ?? 0)} pesan` : "Menunggu data"}
            </p>
          </div>
        </Card>
      </section>

      {/* Stage breakdown */}
      <Stagger className="grid gap-4 lg:grid-cols-3">
        <StaggerItem>
          <Card className="h-full rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <Pill tone="accent" dot>Dapatkan</Pill>
                <Target className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-[15px] font-semibold text-text-primary">Corong akuisisi</h3>
              <p className="mt-0.5 text-xs text-text-secondary">Dari lead hingga pelanggan aktif.</p>
              <div className="mt-4 h-[146px]">
                {data ? <Bar data={funnelData} options={funnelOptions} aria-label="Grafik corong akuisisi" role="img" /> : <ChartPlaceholder loading={loading} text="Belum ada data akuisisi." />}
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <Pill tone="serve" dot>Layani</Pill>
                <Headset className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-[15px] font-semibold text-text-primary">Beban layanan</h3>
              <p className="mt-0.5 text-xs text-text-secondary">Percakapan baru dan yang butuh CS.</p>
              <div className="mt-4 space-y-3.5">
                <Meter label="Percakapan baru" value={data?.serve.conversations ?? 0} max={data?.serve.conversations ?? 0} color={C.serve} />
                <Meter
                  label="Diserahkan ke CS"
                  value={data?.serve.handoffs ?? 0}
                  max={data?.serve.conversations ?? 0}
                  color={C.amber}
                  hint={data?.serve.conversations ? `(${Math.round(((data.serve.handoffs ?? 0) / data.serve.conversations) * 100)}%)` : undefined}
                />
                <Meter label="Tiket terbuka" value={data?.serve.ticketsOpen ?? 0} max={Math.max(data?.serve.ticketsOpen ?? 0, data?.serve.conversations ?? 0)} color="#dc2626" />
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <Pill tone="retain" dot>Pertahankan</Pill>
                <Users className="size-4 text-text-secondary" />
              </div>
              <h3 className="mt-3 font-heading text-[15px] font-semibold text-text-primary">Hasil kampanye</h3>
              <p className="mt-0.5 text-xs text-text-secondary">Penerima yang membalas dan berkonversi.</p>
              <div className="mt-3 flex items-baseline gap-2">
                <p className="font-heading text-3xl font-semibold tracking-tight text-stage-retain-fg">
                  <AnimatedNumber value={data ? data.retain.conversionRate : null} suffix="%" />
                </p>
                <p className="text-xs text-text-secondary">tingkat konversi</p>
              </div>
              <div className="mt-3.5 space-y-3">
                <Meter label="Penerima" value={data?.retain.recipients ?? 0} max={data?.retain.recipients ?? 0} color={C.retain} />
                <Meter label="Berkonversi" value={data?.retain.converted ?? 0} max={data?.retain.recipients ?? 0} color={C.accent} />
              </div>
            </div>
          </Card>
        </StaggerItem>
      </Stagger>

      {/* Quality & proactive outage */}
      <Stagger className="grid gap-4 lg:grid-cols-2">
        <StaggerItem>
          <Card className="h-full rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-[15px] font-semibold text-text-primary">Kualitas layanan</h3>
                <SmilePlus className="size-4 text-text-secondary" />
              </div>
              <p className="mt-0.5 text-xs text-text-secondary">Perasaan pelanggan sebelum dan sesudah dibantu dalam {periodLabel}.</p>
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
                  detail="Eskalasi otomatis ke CS karena pelanggan kesal"
                />
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-[15px] font-semibold text-text-primary">Gangguan area proaktif</h3>
                  {pro && pro.activeIncidents > 0 && <Pill tone="danger" size="xs" dot pulse>{pro.activeIncidents} aktif</Pill>}
                </div>
                <RadioTower className="size-4 text-text-secondary" />
              </div>
              <p className="mt-0.5 text-xs text-text-secondary">
                {pro ? `${pro.activeIncidents} insiden aktif · ${pro.resolvedIncidents} selesai dalam ${periodLabel}` : "Insiden aktif dan selesai."}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <StatBlock
                  icon={<BellRing className="size-3.5" />}
                  tone="accent"
                  label="Diberi tahu lebih dulu"
                  value={pro ? pro.notifiedBeforeReport : null}
                  detail={pro ? `dari ${pro.notified} pelanggan terdampak yang diberi tahu` : "Menunggu data"}
                />
                <StatBlock
                  icon={<TicketCheck className="size-3.5" />}
                  tone="success"
                  label={
                    <>
                      Laporan dicegah <span className="font-semibold text-warning-fg">(est.)</span>
                    </>
                  }
                  extra={
                    <InfoTip
                      id="avoided-reports-tip"
                      text="Perkiraan: pelanggan yang diberi tahu sebelum melapor, lalu tidak membuat tiket atau pesan laporan gangguan sejak pemberitahuan sampai insiden pulih."
                    />
                  }
                  value={pro ? pro.avoidedReportsEstimate : null}
                  detail="Pelanggan terdampak yang tidak perlu menghubungi CS"
                />
              </div>
              <div className="mt-4 border-t border-border/70 pt-3.5">
                <p className="mb-2.5 text-xs font-medium text-text-secondary">Hasil follow-up setelah pulih</p>
                {pro && pro.followUpSent > 0 ? (
                  <div className="space-y-2.5">
                    <Meter label="Sudah lancar" value={pro.followUpOk} max={pro.followUpSent} color={C.accent} />
                    <Meter label="Masih bermasalah" value={pro.followUpDown} max={pro.followUpSent} color="#dc2626" />
                    <Meter label="Belum menjawab" value={pro.followUpNoAnswer} max={pro.followUpSent} color={C.tick} />
                  </div>
                ) : (
                  <p className="text-xs text-text-secondary">Belum ada follow-up pada periode ini.</p>
                )}
              </div>
            </div>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
