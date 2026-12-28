"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Card, Spinner, toast } from "@heroui/react";
import { CheckCircle2, ChevronDown, PlayCircle, TicketX } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage } from "@/lib/api";
import { initials, TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS, timeAgo, VISIT_STATUS } from "@/lib/format";
import { useChannelEvents } from "@/lib/realtime";
import VisitPanel, { type TicketVisit } from "@/components/tickets/VisitPanel";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import SearchField from "@/components/ui/SearchField";
import { AnimatedNumber, SegmentedControl, SpotlightCard, Stagger, StaggerItem } from "@/components/ui/motion";
import { EmptyState, ErrorBanner, SkeletonTable } from "@/components/ui/States";

type TicketRow = {
  id: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  resolvedAt?: string | null;
  customer?: { id: string; name: string; phone: string };
  incident?: { id: string; title: string; status: string } | null;
  /** Fase 4: technician visits, newest first, each with its timeline. */
  visits?: TicketVisit[];
};

const ACTIVE_VISIT = ["SCHEDULED", "ASSIGNED", "ON_THE_WAY", "DELAYED", "ARRIVED"];
/** The visit drives the ticket while it runs and while the customer has not answered "Sudah normal / Belum". */
const visitInCharge = (t: TicketRow) => {
  const v = t.visits?.[0];
  return !!v && (ACTIVE_VISIT.includes(v.status) || (v.status === "DONE" && !v.resolutionAnswer));
};

type Filter = "ACTIVE" | "OPEN" | "IN_PROGRESS" | "DONE" | "ALL";

const nextStep: Record<string, { status: string; label: string; icon: React.ReactNode } | undefined> = {
  OPEN: { status: "IN_PROGRESS", label: "Proses", icon: <PlayCircle className="size-3.5" /> },
  IN_PROGRESS: { status: "RESOLVED", label: "Selesaikan", icon: <CheckCircle2 className="size-3.5" /> },
};

function TicketActionButton({
  ticket,
  updatingId,
  onAdvance,
}: {
  ticket: TicketRow;
  updatingId: string | null;
  onAdvance: (ticket: TicketRow) => void;
}) {
  const step = nextStep[ticket.status];
  if (step && visitInCharge(ticket)) return <span className="text-xs text-text-secondary">Ikuti kunjungan</span>;
  if (!step) {
    return (
      <span className="text-xs tabular-nums text-text-secondary">
        {ticket.resolvedAt ? `Selesai ${timeAgo(ticket.resolvedAt)}` : "—"}
      </span>
    );
  }
  return (
    <Button
      size="sm"
      variant={ticket.status === "OPEN" ? "secondary" : "primary"}
      isDisabled={updatingId === ticket.id}
      onPress={() => onAdvance(ticket)}
    >
      {updatingId === ticket.id ? <Spinner size="sm" color="current" /> : step.icon}
      {step.label}
    </Button>
  );
}

// Keyed by partner so switching partners starts from a clean state.
export default function TicketsPage() {
  const { partnerId } = usePartner();
  return <Tickets key={partnerId} partnerId={partnerId} />;
}

function Tickets({ partnerId }: { partnerId: string }) {
  const [tickets, setTickets] = useState<TicketRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [query, setQuery] = useState("");
  const [updating, setUpdating] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!partnerId) return;
    api<TicketRow[]>(`/api/tickets?partnerId=${encodeURIComponent(partnerId)}`)
      .then((rows) => {
        setTickets(rows);
        setError(null);
      })
      .catch((cause) => setError(errorMessage(cause, "Tiket gagal dimuat.")));
  }, [partnerId]);

  useEffect(load, [load]);
  useInterval(load, 15000);
  // Visit and ticket changes (customer picked a slot, answered "Sudah normal") arrive right away.
  useChannelEvents(partnerId ? `partner-${partnerId}-visits` : null, ["visit:updated"], load);
  useChannelEvents(partnerId ? `partner-${partnerId}-tickets` : null, ["ticket:updated"], load);

  const visitChanged = (updated: TicketVisit) => {
    setTickets((rows) => rows?.map((row) => (row.id === updated.ticketId ? { ...row, visits: row.visits?.map((v) => (v.id === updated.id ? updated : v)) } : row)) ?? null);
    load();
  };

  const visitToggle = (t: TicketRow) => {
    const v = t.visits?.[0];
    if (!v) return null;
    const vs = VISIT_STATUS[v.status] ?? { label: v.status, tone: "neutral" as const };
    const open = expanded === t.id;
    return (
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`visit-${t.id}`}
        onClick={() => setExpanded(open ? null : t.id)}
        className="inline-flex items-center gap-1 rounded-md text-xs text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Pill tone={vs.tone} size="xs" dot>Teknisi: {vs.label.toLowerCase()}</Pill>
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
    );
  };

  const stats = useMemo(() => {
    const s = { OPEN: 0, IN_PROGRESS: 0, DONE: 0, high: 0 };
    for (const t of tickets ?? []) {
      if (t.status === "OPEN") s.OPEN += 1;
      else if (t.status === "IN_PROGRESS") s.IN_PROGRESS += 1;
      else s.DONE += 1;
      if (t.priority === "TINGGI" && (t.status === "OPEN" || t.status === "IN_PROGRESS")) s.high += 1;
    }
    return s;
  }, [tickets]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (tickets ?? []).filter((t) => {
      const passFilter =
        filter === "ALL" ||
        (filter === "ACTIVE" && (t.status === "OPEN" || t.status === "IN_PROGRESS")) ||
        (filter === "DONE" && (t.status === "RESOLVED" || t.status === "CLOSED")) ||
        t.status === filter;
      const passQuery =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.customer?.name.toLowerCase().includes(q) ||
        (TICKET_CATEGORY[t.category] ?? t.category).toLowerCase().includes(q);
      return passFilter && passQuery;
    });
  }, [tickets, filter, query]);

  const advance = async (ticket: TicketRow) => {
    const step = nextStep[ticket.status];
    if (!step) return;
    setUpdating(ticket.id);
    try {
      const updated = await api<TicketRow>(`/api/tickets/${ticket.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: step.status }),
      });
      setTickets((rows) => rows?.map((row) => (row.id === updated.id ? updated : row)) ?? null);
      toast.success(`Tiket #${ticket.id.slice(-6).toUpperCase()} ${step.status === "RESOLVED" ? "selesai" : "diproses"}`);
    } catch (cause) {
      toast.danger("Status tiket gagal diubah", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tiket"
        description="Dibuat otomatis oleh bot dari laporan gangguan, termasuk foto router. Proses dan selesaikan dari sini"
      />

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          { label: "Terbuka", value: stats.OPEN, dot: "bg-[var(--danger)]" },
          { label: "Diproses", value: stats.IN_PROGRESS, dot: "bg-[var(--warning)]" },
          { label: "Selesai", value: stats.DONE, dot: "bg-success-fg" },
          { label: "Prioritas tinggi", value: stats.high, dot: "" },
        ].map((item) => (
          <StaggerItem key={item.label}>
            <SpotlightCard>
              <div className="p-4">
                <p className="flex items-center gap-1.5 truncate text-xs text-text-secondary">
                  {item.dot && <i className={`size-1.5 shrink-0 rounded-full ${item.dot}`} />}
                  {item.label}
                </p>
                <p className="mt-2 font-heading text-2xl font-medium leading-none tabular-nums text-text-primary">
                  <AnimatedNumber value={tickets ? item.value : null} />
                </p>
              </div>

            </SpotlightCard>
          </StaggerItem>
        ))}
      </Stagger>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <Card className="overflow-hidden rounded-[14px] border border-border bg-surface p-0 shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
          <SegmentedControl<Filter>
            id="ticket-filter"
            size="sm"
            ariaLabel="Filter tiket"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ACTIVE", label: "Aktif", count: stats.OPEN + stats.IN_PROGRESS },
              { value: "OPEN", label: "Terbuka", count: stats.OPEN },
              { value: "IN_PROGRESS", label: "Diproses", count: stats.IN_PROGRESS },
              { value: "DONE", label: "Selesai", count: stats.DONE },
              { value: "ALL", label: "Semua", count: tickets?.length ?? 0 },
            ]}
          />
          <SearchField
            ariaLabel="Cari tiket"
            value={query}
            onChange={setQuery}
            placeholder="Cari no. tiket, pelanggan…"
            className="w-full md:w-64"
          />
        </div>

        {!tickets && !error && <SkeletonTable rows={5} />}
        {tickets && visible.length === 0 && (
          <EmptyState
            icon={<TicketX className="size-5" />}
            title={tickets.length ? "Tidak ada tiket yang cocok" : "Belum ada tiket"}
            description={tickets.length ? "Ubah filter atau kata kunci pencarian." : "Coba kirim foto router dari Simulator untuk membuat tiket gangguan."}
          />
        )}

        {tickets && visible.length > 0 && (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-secondary text-left text-xs font-medium text-text-secondary">
                    <th className="px-5 py-3">Tiket</th>
                    <th className="px-5 py-3">Pelanggan</th>
                    <th className="px-5 py-3">Kategori</th>
                    <th className="px-5 py-3">Prioritas</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {visible.flatMap((t, index) => {
                      const st = TICKET_STATUS[t.status] ?? { label: t.status, tone: "neutral" as const };
                      const pr = TICKET_PRIORITY[t.priority] ?? { label: t.priority, tone: "neutral" as const };
                      const visit = expanded === t.id ? t.visits?.[0] : undefined;
                      return [
                        <motion.tr
                          key={t.id}
                          layout
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 8) * 0.02 } }}
                          exit={{ opacity: 0 }}
                          className="border-t border-border/70 transition-colors hover:bg-surface-secondary/50"
                        >
                          <td className="px-5 py-3.5">
                            <p className="font-mono text-[13px] font-semibold tabular-nums text-text-primary">#{t.id.slice(-6).toUpperCase()}</p>
                            <p className="text-xs tabular-nums text-text-secondary">{timeAgo(t.createdAt)}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-[11px] font-semibold text-accent-strong">
                                {initials(t.customer?.name)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-text-primary">{t.customer?.name ?? "—"}</p>
                                <p className="text-xs tabular-nums text-text-secondary">{t.customer?.phone}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-text-primary">{TICKET_CATEGORY[t.category] ?? t.category}</span>
                              {t.incident && (
                                <span title={t.incident.title}>
                                  <Pill tone="warning" size="xs">Gangguan area</Pill>
                                </span>
                              )}
                              {visitToggle(t)}
                            </div>
                          </td>
                          <td className="px-5 py-3.5"><Pill tone={pr.tone} size="xs">{pr.label}</Pill></td>
                          <td className="px-5 py-3.5"><Pill tone={st.tone} size="xs" dot>{st.label}</Pill></td>
                          <td className="px-5 py-3.5 text-right">
                            <TicketActionButton ticket={t} updatingId={updating} onAdvance={advance} />
                          </td>
                        </motion.tr>,
                        ...(visit
                          ? [
                              <motion.tr key={`${t.id}-visit`} id={`visit-${t.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                <td colSpan={6} className="bg-surface-secondary/50 px-5 pb-4 pt-1">
                                  <VisitPanel visit={visit} onChanged={visitChanged} />
                                </td>
                              </motion.tr>,
                            ]
                          : []),
                      ];
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-border md:hidden">
              {visible.map((t) => {
                const st = TICKET_STATUS[t.status] ?? { label: t.status, tone: "neutral" as const };
                const pr = TICKET_PRIORITY[t.priority] ?? { label: t.priority, tone: "neutral" as const };
                return (
                  <div key={t.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-semibold tabular-nums text-text-primary">#{t.id.slice(-6).toUpperCase()}</p>
                        <p className="truncate text-sm font-medium text-text-primary">{t.customer?.name}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                          <span>{TICKET_CATEGORY[t.category] ?? t.category} · {timeAgo(t.createdAt)}</span>
                          {t.incident && <Pill tone="warning" size="xs">Gangguan area</Pill>}
                          {visitToggle(t)}
                        </div>
                      </div>
                      <Pill tone={st.tone} size="xs" dot>{st.label}</Pill>
                    </div>
                    <div className="flex items-center justify-between">
                      <Pill tone={pr.tone} size="xs">Prioritas {pr.label.toLowerCase()}</Pill>
                      <TicketActionButton ticket={t} updatingId={updating} onAdvance={advance} />
                    </div>
                    {expanded === t.id && t.visits?.[0] && (
                      <div id={`visit-${t.id}`}>
                        <VisitPanel visit={t.visits[0]} onChanged={visitChanged} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
