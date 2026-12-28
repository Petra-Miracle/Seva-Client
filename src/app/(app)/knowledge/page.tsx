"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Card } from "@heroui/react";
import { BookOpenText, CalendarRange, ChevronDown, Gauge, Package, Search, Sparkles, Wrench } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { api, errorMessage } from "@/lib/api";
import { rupiah } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import SearchField from "@/components/ui/SearchField";
import { SegmentedControl, SpotlightCard, Stagger, StaggerItem } from "@/components/ui/motion";
import { EmptyState, ErrorBanner, SkeletonGridCards, SkeletonRows } from "@/components/ui/States";

type Faq = { id: string; category: string; question: string; answer: string; keywords?: string[] };
type Pkg = { id: string; name: string; speedMbps: number; monthlyPrice: number; installFee: number; contractMonths?: number };
type Tab = "faq" | "pkg";

function FaqItem({ faq, open, onToggle }: { faq: Faq; open: boolean; onToggle: () => void }) {
  return (
    <div className={`overflow-hidden rounded-xl border bg-surface transition-colors ${open ? "border-accent/40 shadow-soft" : "border-border hover:border-text-secondary/30"}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      >
        <span className="min-w-0 flex-1 text-sm font-medium text-text-primary">{faq.question}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} className="mt-0.5 shrink-0 text-text-secondary">
          <ChevronDown className="size-4" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="border-t border-border/70 px-4 pb-4 pt-3">
              <p className="whitespace-pre-line text-sm leading-6 text-text-secondary">{faq.answer}</p>
              {faq.keywords && faq.keywords.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {faq.keywords.map((k) => (
                    <span key={k} className="rounded-md bg-surface-secondary px-2 py-0.5 text-[11px] text-text-secondary">#{k}</span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function KnowledgePage() {
  const { partnerId } = usePartner();
  return <Knowledge key={partnerId} partnerId={partnerId} />;
}

function Knowledge({ partnerId }: { partnerId: string }) {
  const [faqs, setFaqs] = useState<Faq[] | null>(null);
  const [packages, setPackages] = useState<Pkg[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("faq");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!partnerId) return;
    const q = `partnerId=${encodeURIComponent(partnerId)}`;
    Promise.all([api<Faq[]>(`/api/knowledge/faq?${q}`), api<Pkg[]>(`/api/knowledge/packages?${q}`)])
      .then(([f, p]) => {
        setFaqs(f);
        setPackages(p);
        setError(null);
      })
      .catch((cause) => setError(errorMessage(cause, "Knowledge base gagal dimuat.")));
  }, [partnerId]);

  useEffect(load, [load]);

  const categories = useMemo(() => Array.from(new Set((faqs ?? []).map((f) => f.category))).sort(), [faqs]);

  const visibleFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (faqs ?? []).filter(
      (f) =>
        (category === "ALL" || f.category === category) &&
        (!q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q) || f.keywords?.some((k) => k.toLowerCase().includes(q))),
    );
  }, [faqs, query, category]);

  const sortedPackages = useMemo(() => [...(packages ?? [])].sort((a, b) => a.monthlyPrice - b.monthlyPrice), [packages]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sumber jawaban bot"
        title="Knowledge base"
        description="FAQ dan katalog paket yang dipakai bot dan AI untuk menjawab pelanggan. Pertanyaan di luar daftar ini diserahkan ke CS."
        actions={
          <SegmentedControl<Tab>
            id="knowledge-tab"
            size="sm"
            ariaLabel="Jenis konten"
            value={tab}
            onChange={setTab}
            options={[
              { value: "faq", label: "FAQ", icon: <BookOpenText className="size-3.5" />, count: faqs?.length },
              { value: "pkg", label: "Katalog paket", icon: <Package className="size-3.5" />, count: packages?.length },
            ]}
          />
        }
      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      <AnimatePresence mode="wait">
        {tab === "faq" ? (
          <motion.div
            key="faq"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="grid min-w-0 gap-4 lg:grid-cols-[248px_1fr]"
          >
            <Card className="h-fit min-w-0 rounded-[14px] border border-border bg-surface p-4 shadow-soft lg:sticky lg:top-6">
              <SearchField
                ariaLabel="Cari FAQ"
                value={query}
                onChange={setQuery}
                placeholder="Cari pertanyaan…"
              />
              <p className="mb-2 mt-4 px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">Kategori</p>
              <div className="flex flex-wrap gap-1 lg:flex-col">
                {["ALL", ...categories].map((c) => {
                  const active = category === c;
                  const count = c === "ALL" ? faqs?.length ?? 0 : faqs?.filter((f) => f.category === c).length ?? 0;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`relative flex shrink-0 items-center justify-between gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors ${
                        active ? "text-accent-strong" : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary"
                      }`}
                    >
                      {active && <motion.span layoutId="faq-cat" className="absolute inset-0 rounded-lg bg-accent-soft" />}
                      <span className="relative truncate">{c === "ALL" ? "Semua" : c}</span>
                      <span className="relative text-xs tabular-nums opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>
            </Card>

            <div className="min-w-0 space-y-2.5">
              {!faqs && !error && <Card className="rounded-[14px] border border-border bg-surface p-5 shadow-soft"><SkeletonRows rows={5} /></Card>}
              {faqs && visibleFaqs.length === 0 && (
                <Card className="rounded-[14px] border border-border bg-surface shadow-soft">
                  <EmptyState icon={<Search className="size-5" />} title="Tidak ada FAQ yang cocok" description="Pertanyaan seperti ini akan diserahkan bot ke CS." />
                </Card>
              )}
              <Stagger className="space-y-2.5" key={`${category}:${query}`}>
                {visibleFaqs.map((f) => (
                  <StaggerItem key={f.id}>
                    {category === "ALL" && (
                      <div className="mb-1">
                        <Pill tone="accent" size="xs">{f.category}</Pill>
                      </div>
                    )}
                    <FaqItem faq={f} open={openId === f.id} onToggle={() => setOpenId(openId === f.id ? null : f.id)} />
                  </StaggerItem>
                ))}
              </Stagger>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="pkg"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {!packages && !error && <SkeletonGridCards count={3} />}
            {packages?.length === 0 && (
              <Card className="rounded-[14px] border border-border bg-surface shadow-soft">
                <EmptyState icon={<Package className="size-5" />} title="Belum ada paket" description="Paket aktif mitra akan tampil di sini." />
              </Card>
            )}
            <Stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {sortedPackages.map((p, index) => {
                const featured = sortedPackages.length >= 3 && index === 1;
                return (
                  <StaggerItem key={p.id} className="h-full">
                    <SpotlightCard className={`h-full ${featured ? "border-accent/50 ring-1 ring-accent/15" : ""}`}>
                      <div className="p-5 sm:p-6">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-heading text-base font-semibold text-text-primary">{p.name}</p>
                          {featured && (
                            <Pill tone="accent" size="xs">
                              <Sparkles className="size-3" /> Populer
                            </Pill>
                          )}
                        </div>
                        <div className="mt-4 flex items-baseline gap-1">
                          <span className={`font-heading text-3xl font-semibold tabular-nums tracking-tight ${featured ? "text-accent" : "text-text-primary"}`}>
                            {rupiah(p.monthlyPrice)}
                          </span>
                          <span className="text-xs text-text-secondary">/bulan</span>
                        </div>
                        <ul className="mt-5 space-y-2.5 border-t border-border/70 pt-4 text-sm text-text-secondary">
                          <li className="flex items-center gap-2.5">
                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Gauge className="size-3.5" /></span>
                            <span>Kecepatan hingga <strong className="font-semibold tabular-nums text-text-primary">{p.speedMbps} Mbps</strong></span>
                          </li>
                          <li className="flex items-center gap-2.5">
                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-stage-serve-bg text-stage-serve-fg"><Wrench className="size-3.5" /></span>
                            <span>Biaya pasang <strong className="font-semibold tabular-nums text-text-primary">{rupiah(p.installFee)}</strong></span>
                          </li>
                          {p.contractMonths != null && p.contractMonths > 0 && (
                            <li className="flex items-center gap-2.5">
                              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-stage-retain-bg text-stage-retain-fg"><CalendarRange className="size-3.5" /></span>
                              <span>Kontrak <strong className="font-semibold tabular-nums text-text-primary">{p.contractMonths} bulan</strong></span>
                            </li>
                          )}
                        </ul>
                      </div>
                    </SpotlightCard>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
