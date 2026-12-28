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
  LinearScale,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  ArrowUpRight,
  Info,
  MessagesSquare,
  RefreshCw,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage, isAbort } from "@/lib/api";
import { clock, CONVERSATION_SOURCE, numberFormat, partnerLabel, shortDate } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import { AnimatedNumber, SegmentedControl, SpotlightCard, Stagger, StaggerItem } from "@/components/ui/motion";
import { ErrorBanner } from "@/components/ui/States";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip);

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
  /** Progress 3 Fase 8: proposal KPIs per stage. */
  kpis?: ProposalKpis;
};

type Median = { count: number; medianMs: number | null };
type ProposalKpis = {
  calm: { unplannedIncidents: number; unplannedNotified: number; firstNoticeMedianMin: number | null; plannedIncidents: number; plannedPreNoticed: number };
  efficiency: {
    fcr: { eligible: number; resolved: number; percent: number | null };
    visits: { total: number; finished: number; onTime: number; late: number; onTimePercent: number | null; avgDelayCount: number | null };
    responseMs: { bot: Median; ai: Median; agent: Median };
  };
  quality: { closedTickets: number; verified: number; autoClosed: number; unconfirmed: number; verifiedPercent: number | null; reopenedAfterVisit: number; stillDownAfterOutage: number };
  growth: {
    sources: { source: string; count: number }[];
    activation: { started: number; done: number; percent: number | null };
    promoConsent: { activated: number; optedIn: number; percent: number | null };
    optOut: { count: number; base: number; percent: number | null };
  };
  cost: { aiShareTarget: number; categories: { utility: number; marketing: number; service: number; ai: number } };
};

type Period = "7" | "30" | "90";

// One accent (AI, the number this console is about); everything else sits on neutral steps of the ramp.
const C = {
  ink: "#092c35",
  accent: "#147d70",
  bot: "#c3cdce",
  agent: "#6b7f82",
  muted: "#9aa9ab",
  danger: "#b42318",
  grid: "#edf1f1",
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

function KpiCard({
  label,
  value,
  suffix,
  footer,
  attention = false,
  href,
}: {
  label: string;
  value: number | null;
  suffix?: string;
  footer: React.ReactNode;
  attention?: boolean;
  href?: string;
}) {
  const cardBody = (
    <div className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] text-text-secondary" title={label}>{label}</p>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-heading text-[26px] font-medium leading-none tabular-nums tracking-tight text-text-primary sm:text-[32px]">
          <AnimatedNumber value={value} suffix={suffix} />
        </p>
        {href && <ArrowUpRight className="size-4 text-text-secondary/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
        {footer}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="group block h-full outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[14px]">
        <SpotlightCard className={`h-full transition-colors group-hover:border-text-secondary/25 ${attention ? "border-warning-fg/30" : ""}`}>
          {cardBody}
        </SpotlightCard>
      </Link>
    );
  }

  return (
    <SpotlightCard className={`h-full ${attention ? "border-warning-fg/30" : ""}`}>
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

function StatBlock({
  label,
  value,
  suffix,
  detail,
  extra,
}: {
  label: React.ReactNode;
  value: number | null;
  suffix?: string;
  detail: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex h-4 items-center gap-1.5">
        <p className="min-w-0 flex-1 truncate text-xs text-text-secondary">{label}</p>
        {extra}
      </div>
      <p className="mt-2 font-heading text-2xl font-medium leading-none tabular-nums tracking-tight text-text-primary">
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

/** "1,3 dtk" / "850 md" for response-time medians. */
function seconds(ms: number | null) {
  if (ms == null) return "—";
  return ms < 1000 ? `${ms} md` : `${(ms / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} dtk`;
}

const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

function StageCard({ stage, title, description, children }: { stage: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="h-full min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
      <div className="flex h-full flex-col p-5">
        <p className="text-xs text-text-secondary">{stage}</p>
        <h3 className="mt-1 font-heading text-[15px] font-medium text-text-primary">{title}</h3>
        <p className="mt-0.5 text-xs text-text-secondary">{description}</p>
        <div className="mt-4 flex flex-1 flex-col border-t border-border pt-4">{children}</div>
      </div>
    </Card>
  );
}

/** One stacked bar for a share, with a legend under it. */
function ShareBar({ parts, label }: { parts: { label: string; value: number; color: string }[]; label: string }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-surface-secondary" role="img" aria-label={label}>
        {total > 0 && parts.map((p) => (p.value ? <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} className="h-full first:rounded-l-full last:rounded-r-full" /> : null))}
      </div>
      <ul className="mt-2.5 space-y-1.5 text-xs">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-text-secondary">
              <i className="size-2 rounded-[2px]" style={{ background: p.color }} />
              {p.label}
            </span>
            <span className="tabular-nums text-text-primary">{numberFormat.format(p.value)}</span>
          </li>
        ))}
      </ul>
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
  const k = data?.kpis;
  const sources = useMemo(() => k?.growth.sources ?? [], [k]);

  const dailyData = useMemo(
    () => ({
      labels: daily.map((d) => shortDate(d.date)),
      datasets: [
        { label: "AI", data: daily.map((d) => d.ai), backgroundColor: C.accent, hoverBackgroundColor: "#0d5a52" },
        { label: "Bot", data: daily.map((d) => d.automated), backgroundColor: C.bot, hoverBackgroundColor: "#aebbbc" },
        { label: "CS", data: daily.map((d) => d.agent), backgroundColor: C.agent, hoverBackgroundColor: "#56696c" },
      ].map((set) => ({ ...set, stack: "replies", borderRadius: 3, borderSkipped: false as const, maxBarThickness: 18, categoryPercentage: 0.72 })),
    }),
    [daily],
  );

  const dailyOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    animation: { duration: 500, easing: "easeOutQuart" },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...tooltip,
        usePointStyle: false,
        callbacks: {
          footer: (items) => {
            const point = daily[items[0]?.dataIndex ?? -1];
            return point ? `Pesan pelanggan: ${numberFormat.format(point.customer)}` : "";
          },
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        border: { display: false },
        ticks: { color: C.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: period === "7" ? 7 : 8, font: { size: 11 } },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        grid: { color: C.grid },
        border: { display: false },
        ticks: { color: C.tick, precision: 0, font: { size: 11 }, padding: 8, maxTicksLimit: 5 },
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
          backgroundColor: [C.bot, C.muted, C.accent],
          hoverBackgroundColor: ["#aebbbc", "#86979a", "#0d5a52"],
          borderRadius: 4,
          borderSkipped: false as const,
          barThickness: 14,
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
        backgroundColor: replies ? [C.accent, C.bot, C.agent] : ["#edf1f1"],
        hoverBackgroundColor: replies ? ["#0d5a52", "#aebbbc", "#56696c"] : ["#e3e9e9"],
        borderWidth: 0,
        borderRadius: replies ? 2 : 0,
        spacing: replies ? 2 : 0,
      },
    ],
  };

  const doughnutOptions: ChartOptions<"doughnut"> = {
    cutout: "84%",
    animation: { animateRotate: true, duration: 850, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip: { ...tooltip, callbacks: { label: (item) => ` ${item.label}: ${item.parsed}%` } } },
  };

  const sourceData = useMemo(
    () => ({
      labels: sources.map((s) => CONVERSATION_SOURCE[s.source] ?? s.source),
      datasets: [
        {
          data: sources.map((s) => s.count),
          // Entry points carry the accent; "Langsung" (no link) stays neutral.
          backgroundColor: sources.map((s) => (s.source === "DIRECT" ? C.bot : C.accent)),
          hoverBackgroundColor: sources.map((s) => (s.source === "DIRECT" ? "#aebbbc" : "#0d5a52")),
          borderRadius: 4,
          borderSkipped: false as const,
          barThickness: 12,
        },
      ],
    }),
    [sources],
  );

  const sourceOptions: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: "y",
    animation: { duration: 600, easing: "easeOutQuart" },
    plugins: { legend: { display: false }, tooltip: { ...tooltip, callbacks: { label: (item) => ` ${numberFormat.format(Number(item.parsed.x))} percakapan` } } },
    scales: {
      x: { beginAtZero: true, grid: { color: C.grid }, border: { display: false }, ticks: { color: C.tick, precision: 0, font: { size: 11 } } },
      y: { grid: { display: false }, border: { display: false }, ticks: { color: "#3b5255", font: { family: "Inter", weight: 500, size: 12 } } },
    },
  };

  const periodLabel = `${period} hari terakhir`;
  const hasOpenTickets = (data?.serve.ticketsOpen ?? 0) > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ringkasan"
        description={`${partnerName ? `${partnerLabel(partnerName)} · ` : ""}Akuisisi, layanan, dan retensi pelanggan. Diperbarui otomatis tiap 30 detik`}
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
                <span className="size-2 rounded-full bg-[var(--danger)]" />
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
      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StaggerItem>
          <KpiCard
            label="Tiket terbuka"
            value={data ? data.serve.ticketsOpen : null}
            attention={hasOpenTickets}
            href="/tickets"
            footer={
              data ? (
                hasOpenTickets ? (
                  <span className="inline-flex items-center gap-1.5 text-warning-fg"><i className="size-1.5 rounded-full bg-[var(--warning)]" />Perlu ditangani</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5"><i className="size-1.5 rounded-full bg-success-fg" />Semua tertangani</span>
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
            footer={
              <span>
                <span className="tabular-nums text-text-primary">{data ? numberFormat.format(data.serve.aiMessages) : "—"}</span> AI ·{" "}
                <span className="tabular-nums text-text-primary">{data ? numberFormat.format(data.serve.botMessages ?? 0) : "—"}</span> bot
              </span>
            }
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Lead baru"
            value={data ? data.acquire.leads : null}
            footer={<span>{periodLabel}</span>}
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Konversi langganan"
            value={data ? data.acquire.conversionRate : null}
            suffix="%"
            footer={
              <span>
                <span className="tabular-nums text-text-primary">{data ? numberFormat.format(data.acquire.activeSubscriptions ?? 0) : "—"}</span> aktif dari{" "}
                {data ? numberFormat.format(data.acquire.subscriptions) : "—"} langganan
              </span>

            }
          />
        </StaggerItem>
      </Stagger>

      {/* Main charts */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
          <div className="p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-[15px] font-medium text-text-primary">Balasan harian</h2>
                <p className="mt-0.5 text-xs text-text-secondary">Siapa yang membalas pelanggan setiap hari. Arahkan kursor untuk jumlah pesan pelanggan</p>
              </div>
              <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-text-secondary">
                {[
                  ["AI", C.accent],
                  ["Bot", C.bot],
                  ["CS", C.agent],
                ].map(([label, color]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <i className="size-2 rounded-[2px]" style={{ background: color }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative h-[240px] sm:h-[272px]">
              {data && hasTrend ? (
                <Bar data={dailyData} options={dailyOptions} aria-label="Grafik balasan harian per penjawab" role="img" />
              ) : (
                <ChartPlaceholder loading={loading} text="Belum ada pesan pada periode ini. Coba kirim pesan dari Simulator." />
              )}
            </div>
          </div>
        </Card>

        <Card className="min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
          <div className="flex h-full flex-col p-5">
            <div>
              <h2 className="font-heading text-[15px] font-medium text-text-primary">Efisiensi AI</h2>
              <p className="mt-0.5 text-xs text-text-secondary">Porsi balasan dalam {periodLabel}. Alur bot tidak memakai kuota AI</p>
            </div>
            <div className="relative mx-auto mt-4 size-44">
              {data ? (
                <Doughnut data={doughnutData} options={doughnutOptions} aria-label="Grafik porsi jawaban AI" role="img" />
              ) : (
                <div className={`size-full rounded-full ${loading ? "shimmer-bg" : "bg-surface-secondary"}`} />
              )}
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="font-heading text-3xl font-medium tabular-nums tracking-tight text-text-primary">
                    <AnimatedNumber value={data ? aiPercent : null} suffix="%" />
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-text-secondary">oleh AI</p>
                </div>
              </div>
            </div>
            <div className="mt-auto grid grid-cols-3 divide-x divide-border border-t border-border pt-4">
              {[
                { label: "AI", value: data?.serve.aiMessages, color: C.accent, title: "Balasan yang memakai AI" },
                { label: "Bot", value: data?.serve.botMessages, color: C.bot, title: "Balasan alur bot tanpa kuota AI" },
                { label: "CS", value: data?.serve.agentMessages, color: C.agent, title: "Balasan petugas CS" },
              ].map((item) => (
                <div key={item.label} className="px-3 first:pl-0 last:pr-0" title={item.title}>
                  <p className="flex items-center gap-1.5 text-xs text-text-secondary">
                    <i className="size-2 rounded-[2px]" style={{ background: item.color }} />
                    {item.label}
                  </p>
                  <p className="mt-1.5 font-heading text-lg font-medium leading-none tabular-nums text-text-primary">
                    <AnimatedNumber value={item.value ?? null} />
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs tabular-nums text-text-secondary">
              <MessagesSquare className="size-3.5 shrink-0" />
              {data ? `${numberFormat.format(replies)} balasan dari ${numberFormat.format(data.serve.totalMessages ?? 0)} pesan` : "Menunggu data"}
            </p>
          </div>
        </Card>
      </section>


      {/* Progress 3 Fase 8: proposal KPIs, one card per zero-anxiety stage */}
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <StaggerItem>
          <StageCard stage="Tahap 0 · Ketenangan" title="Kabari lebih dulu" description={`Gangguan dan maintenance dalam ${periodLabel}`}>
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-1">
              <StatBlock
                label="Dikabari sebelum melapor"
                value={pro ? pctOf(pro.notifiedBeforeReport, pro.notified) : null}
                suffix="%"
                detail={pro?.notified ? `${numberFormat.format(pro.notifiedBeforeReport)} dari ${numberFormat.format(pro.notified)} pelanggan terdampak` : "Belum ada pemberitahuan"}
                extra={<InfoTip id="kpi-proactive" text="Pelanggan terdampak gangguan mendadak atau maintenance yang menerima kabar pertama sebelum mereka sendiri melapor. Dihitung sekali per insiden per pelanggan." />}
              />
              <StatBlock
                label="Sampai kabar pertama"
                value={k?.calm.firstNoticeMedianMin ?? null}
                suffix=" mnt"
                detail={k?.calm.unplannedNotified ? `Median dari ${k.calm.unplannedNotified} gangguan mendadak` : "Belum ada gangguan mendadak yang dikabari"}
                extra={<InfoTip id="kpi-first-notice" text="Median selisih waktu mulai gangguan mendadak dengan kabar pertama yang terkirim ke pelanggan. Maintenance terjadwal tidak dihitung karena dikabari sebelum mulai." />}
              />
            </div>
            <p className="mt-auto pt-4 text-xs text-text-secondary">
              Maintenance dikabari H-1:{" "}
              <span className="tabular-nums text-text-primary">{k ? `${k.calm.plannedPreNoticed} dari ${k.calm.plannedIncidents}` : "—"}</span>
            </p>
          </StageCard>
        </StaggerItem>

        <StaggerItem>
          <StageCard stage="Tahap 1–2 · Efisiensi" title="Diagnosis dan teknisi" description="Selesai di kontak pertama, kunjungan, dan waktu balas">
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-1">
              <StatBlock
                label={<>Selesai di kontak pertama <span className="text-text-secondary/80">(perkiraan)</span></>}
                value={k?.efficiency.fcr.percent ?? null}
                suffix="%"
                detail={k?.efficiency.fcr.eligible ? `${numberFormat.format(k.efficiency.fcr.resolved)} dari ${numberFormat.format(k.efficiency.fcr.eligible)} percakapan` : "Belum ada percakapan"}
                extra={<InfoTip id="kpi-fcr" text="Perkiraan: percakapan berisi pesan pelanggan yang tidak diserahkan ke CS, tiketnya tidak dibuka ulang setelah kunjungan, dan pelanggan tidak memulai percakapan baru dalam 7 hari. Simulator membuat sesi baru tiap dibuka, jadi angka demo cenderung rendah." />}
              />
              <StatBlock
                label="Kunjungan tepat waktu"
                value={k?.efficiency.visits.onTimePercent ?? null}
                suffix="%"
                detail={k?.efficiency.visits.finished ? `${k.efficiency.visits.onTime} tepat · ${k.efficiency.visits.late} terlambat · rata-rata ${String(k.efficiency.visits.avgDelayCount ?? 0).replace(".", ",")}× tunda` : "Belum ada kunjungan yang sampai"}
                extra={<InfoTip id="kpi-visits" text="Kunjungan berstatus Tiba atau Selesai. Tepat waktu = tidak pernah berstatus Terlambat. Rata-rata tunda dihitung dari semua kunjungan yang tidak dibatalkan." />}
              />
            </div>
            <div className="mt-auto pt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs text-text-secondary">
                Median waktu balas
                <InfoTip id="kpi-response" text="Selisih waktu pesan pelanggan dengan balasan pertama. Target: bot di bawah 1 detik, AI di bawah 5 detik." />
              </p>
              <dl className="grid grid-cols-3 divide-x divide-border text-xs">
                {[
                  ["Bot", k?.efficiency.responseMs.bot],
                  ["AI", k?.efficiency.responseMs.ai],
                  ["CS", k?.efficiency.responseMs.agent],
                ].map(([label, m]) => {
                  const median = m as Median | undefined;
                  return (
                    <div key={label as string} className="px-3 first:pl-0 last:pr-0">
                      <dt className="text-text-secondary">{label as string}</dt>
                      <dd className="mt-1 font-heading text-base font-medium tabular-nums text-text-primary">{seconds(median?.medianMs ?? null)}</dd>
                      <dd className="text-[11px] tabular-nums text-text-secondary">{median ? `${numberFormat.format(median.count)} balasan` : "—"}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </StageCard>
        </StaggerItem>

        <StaggerItem>
          <StageCard stage="Tahap 3 · Kualitas" title="Penyelesaian terverifikasi" description={`Tiket yang ditutup dalam ${periodLabel}`}>
            <StatBlock
              label="Dikonfirmasi pelanggan"
              value={k?.quality.verifiedPercent ?? null}
              suffix="%"
              detail={k?.quality.closedTickets ? `${k.quality.verified} dari ${k.quality.closedTickets} tiket dijawab "Sudah normal" atau "Sudah lancar"` : "Belum ada tiket yang ditutup"}
              extra={<InfoTip id="kpi-verified" text='Tiket selesai yang pelanggannya menjawab "Sudah normal" setelah kunjungan teknisi atau "Sudah lancar" setelah gangguan area. Ditutup otomatis (tanpa jawaban 24 jam) dihitung terpisah.' />}
            />
            <div className="mt-4">
              <ShareBar
                label="Cara tiket ditutup"
                parts={[
                  { label: "Dikonfirmasi pelanggan", value: k?.quality.verified ?? 0, color: C.accent },
                  { label: "Ditutup otomatis (24 jam)", value: k?.quality.autoClosed ?? 0, color: C.muted },
                  { label: "Ditutup tanpa konfirmasi", value: k?.quality.unconfirmed ?? 0, color: C.bot },
                ]}
              />
            </div>
            <p className="mt-auto pt-4 text-xs text-text-secondary">
              Dibuka ulang karena belum normal: <span className="tabular-nums text-text-primary">{k ? k.quality.reopenedAfterVisit : "—"}</span> · Masih bermasalah setelah gangguan:{" "}
              <span className="tabular-nums text-text-primary">{k ? k.quality.stillDownAfterOutage : "—"}</span>
            </p>
          </StageCard>
        </StaggerItem>
      </Stagger>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
          <div className="p-5">
            <p className="text-xs text-text-secondary">Campaign & go-to-market</p>
            <h3 className="mt-1 font-heading text-[15px] font-medium text-text-primary">Pintu masuk dan persetujuan</h3>
            <p className="mt-0.5 text-xs text-text-secondary">Percakapan berisi pesan pelanggan per pintu masuk dalam {periodLabel}</p>
            <div className="mt-4 grid gap-6 border-t border-border pt-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="relative h-[200px]">
                {sources.length ? (
                  <Bar data={sourceData} options={sourceOptions} aria-label="Grafik percakapan per pintu masuk" role="img" />
                ) : (
                  <ChartPlaceholder loading={loading} text="Belum ada percakapan pada periode ini." />
                )}
              </div>
              <div className="grid content-start gap-5">
                <StatBlock
                  label="Aktivasi selesai"
                  value={k?.growth.activation.percent ?? null}
                  suffix="%"
                  detail={k?.growth.activation.started ? `${k.growth.activation.done} dari ${k.growth.activation.started} pelanggan yang memulai` : "Belum ada aktivasi"}
                />
                <StatBlock
                  label="Setuju info promo"
                  value={k?.growth.promoConsent.percent ?? null}
                  suffix="%"
                  detail={k?.growth.promoConsent.activated ? `${k.growth.promoConsent.optedIn} dari ${k.growth.promoConsent.activated} yang menyelesaikan aktivasi` : "Belum ada aktivasi selesai"}
                />
                <StatBlock
                  label="Berhenti promo"
                  value={k?.growth.optOut.percent ?? null}
                  suffix="%"
                  detail={k?.growth.optOut.base ? `${k.growth.optOut.count} dari ${k.growth.optOut.base} penerima promo` : "Belum ada penerima promo"}
                  extra={<InfoTip id="kpi-optout" text="Pelanggan yang menekan Berhenti promo atau mengetik STOP dalam periode, dibanding penerima promo (yang masih setuju ditambah yang berhenti dalam periode)." />}
                />
              </div>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
          <div className="flex h-full flex-col p-5">
            <p className="text-xs text-text-secondary">Biaya</p>
            <h3 className="mt-1 font-heading text-[15px] font-medium text-text-primary">Porsi AI dan kategori pesan</h3>
            <p className="mt-0.5 text-xs text-text-secondary">Pesan keluar dalam {periodLabel}</p>
            <div className="mt-4 border-t border-border pt-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-text-secondary">Balasan memakai AI</p>
                <p className={`text-xs ${aiPercent < (k?.cost.aiShareTarget ?? 40) ? "text-success-fg" : "text-warning-fg"}`}>Target di bawah {k?.cost.aiShareTarget ?? 40}%</p>
              </div>
              <p className="mt-1.5 font-heading text-2xl font-medium leading-none tabular-nums text-text-primary">
                <AnimatedNumber value={data ? aiPercent : null} suffix="%" />
              </p>
              <div className="relative mt-3 h-2 rounded-full bg-surface-secondary" role="img" aria-label={`Porsi AI ${aiPercent}% dengan garis target ${k?.cost.aiShareTarget ?? 40}%`}>
                <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${aiPercent}%` }} />
                <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: `${k?.cost.aiShareTarget ?? 40}%` }} aria-hidden />
              </div>
            </div>
            <div className="mt-5">
              <ShareBar
                label="Pesan per kategori"
                parts={[
                  { label: "Layanan (bot dan CS)", value: k?.cost.categories.service ?? 0, color: C.bot },
                  { label: "Template utility", value: k?.cost.categories.utility ?? 0, color: C.muted },
                  { label: "Template marketing", value: k?.cost.categories.marketing ?? 0, color: C.agent },
                  { label: "AI", value: k?.cost.categories.ai ?? 0, color: C.accent },
                ]}
              />
            </div>
            <p className="mt-auto pt-4 text-[11px] leading-4 text-text-secondary">Tarif per kategori mengikuti ketentuan Meta untuk WhatsApp Business. Dashboard hanya menghitung jumlah pesan, bukan biaya.</p>
          </div>
        </Card>
      </section>

      {/* Stage breakdown */}
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <StaggerItem>
          <Card className="h-full min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <p className="text-xs text-text-secondary">Dapatkan</p>
              <h3 className="mt-1 font-heading text-[15px] font-medium text-text-primary">Corong akuisisi</h3>
              <p className="mt-0.5 text-xs text-text-secondary">Dari lead hingga pelanggan aktif</p>
              <div className="mt-4 h-[146px]">
                {data ? <Bar data={funnelData} options={funnelOptions} aria-label="Grafik corong akuisisi" role="img" /> : <ChartPlaceholder loading={loading} text="Belum ada data akuisisi." />}
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <p className="text-xs text-text-secondary">Layani</p>
              <h3 className="mt-1 font-heading text-[15px] font-medium text-text-primary">Beban layanan</h3>
              <p className="mt-0.5 text-xs text-text-secondary">Percakapan baru dan yang butuh CS</p>
              <div className="mt-4 space-y-3.5">
                <Meter label="Percakapan baru" value={data?.serve.conversations ?? 0} max={data?.serve.conversations ?? 0} color={C.ink} />
                <Meter
                  label="Diserahkan ke CS"
                  value={data?.serve.handoffs ?? 0}
                  max={data?.serve.conversations ?? 0}
                  color={C.agent}
                  hint={data?.serve.conversations ? `(${Math.round(((data.serve.handoffs ?? 0) / data.serve.conversations) * 100)}%)` : undefined}
                />
                <Meter label="Tiket terbuka" value={data?.serve.ticketsOpen ?? 0} max={Math.max(data?.serve.ticketsOpen ?? 0, data?.serve.conversations ?? 0)} color={C.danger} />
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <p className="text-xs text-text-secondary">Pertahankan</p>
              <h3 className="mt-1 font-heading text-[15px] font-medium text-text-primary">Hasil kampanye</h3>
              <p className="mt-0.5 text-xs text-text-secondary">Penerima yang membalas dan berkonversi</p>
              <div className="mt-3 flex items-baseline gap-2">
                <p className="font-heading text-3xl font-medium tabular-nums tracking-tight text-text-primary">
                  <AnimatedNumber value={data ? data.retain.conversionRate : null} suffix="%" />
                </p>
                <p className="text-xs text-text-secondary">tingkat konversi</p>
              </div>
              <div className="mt-3.5 space-y-3">
                <Meter label="Penerima" value={data?.retain.recipients ?? 0} max={data?.retain.recipients ?? 0} color={C.bot} />
                <Meter label="Berkonversi" value={data?.retain.converted ?? 0} max={data?.retain.recipients ?? 0} color={C.accent} />
              </div>
            </div>
          </Card>
        </StaggerItem>
      </Stagger>

      {/* Quality & proactive outage */}
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StaggerItem>
          <Card className="h-full min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-[15px] font-medium text-text-primary">Kualitas layanan</h3>
              </div>
              <p className="mt-0.5 text-xs text-text-secondary">Perasaan pelanggan sebelum dan sesudah dibantu dalam {periodLabel}.</p>
              <div className="mt-4 grid gap-x-6 gap-y-5 border-t border-border pt-4 sm:grid-cols-2">
                <StatBlock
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
                  label="Terbantu"
                  value={csat?.helpedPercent ?? null}
                  suffix="%"
                  detail={csat?.answered ? `${csat.helped} dari ${csat.answered} jawaban pertanyaan kepuasan` : "Belum ada jawaban pertanyaan kepuasan"}
                />
                <StatBlock
                  label="Prioritas tinggi"
                  value={data ? data.serve.highPriority ?? 0 : null}
                  detail="Percakapan berprioritas tinggi atau mendesak"
                />
                <StatBlock
                  label="Diserahkan karena kesal"
                  value={data ? data.serve.upsetHandoffs ?? 0 : null}
                  detail="Eskalasi otomatis ke CS karena pelanggan kesal"
                />
              </div>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full min-w-0 rounded-[14px] border border-border bg-surface shadow-soft">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-[15px] font-medium text-text-primary">Gangguan area proaktif</h3>
                  {pro && pro.activeIncidents > 0 && <Pill tone="danger" size="xs" dot>{pro.activeIncidents} aktif</Pill>}
                </div>
              </div>
              <p className="mt-0.5 text-xs text-text-secondary">
                {pro ? `${pro.activeIncidents} insiden aktif · ${pro.resolvedIncidents} selesai dalam ${periodLabel}` : "Insiden aktif dan selesai."}
              </p>
              <div className="mt-4 grid gap-x-6 gap-y-5 border-t border-border pt-4 sm:grid-cols-2">
                <StatBlock
                  label="Diberi tahu lebih dulu"
                  value={pro ? pro.notifiedBeforeReport : null}
                  detail={pro ? `dari ${pro.notified} pelanggan terdampak yang diberi tahu` : "Menunggu data"}
                />
                <StatBlock
                  label={
                    <>
                      Laporan dicegah <span className="text-text-secondary/80">(perkiraan)</span>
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
              <div className="mt-5 border-t border-border pt-4">
                <p className="mb-2.5 text-xs font-medium text-text-secondary">Hasil follow-up setelah pulih</p>
                {pro && pro.followUpSent > 0 ? (
                  <div className="space-y-2.5">
                    <Meter label="Sudah lancar" value={pro.followUpOk} max={pro.followUpSent} color={C.accent} />
                    <Meter label="Masih bermasalah" value={pro.followUpDown} max={pro.followUpSent} color={C.danger} />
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
