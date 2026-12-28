"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  Headset,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  RadioTower,
  RefreshCw,
  Search,
  Ticket,
  X,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useSidebar } from "@/hooks/useSidebar";
import { useInterval } from "@/hooks/useInterval";
import { api } from "@/lib/api";
import { useChannelEvents, useRealtimeStatus, type RealtimeStatus } from "@/lib/realtime";
import AppSelect from "@/components/ui/AppSelect";
import CommandPalette from "@/components/ui/CommandPalette";
import { Logo } from "@/components/layout/Logo";

const nav = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/tickets", label: "Tiket", icon: Ticket },
  { href: "/outages", label: "Gangguan area", icon: RadioTower },
  { href: "/campaigns", label: "Kampanye", icon: Megaphone },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
];

function isActive(pathname: string | null, href: string) {
  return Boolean(pathname?.startsWith(href));
}

function NavList({
  pathname,
  needsHuman,
  layoutId,
  onNavigate,
}: {
  pathname: string | null;
  needsHuman: number;
  layoutId: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navigasi utama" className="space-y-0.5">
      {nav.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`group relative flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[13.5px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-mint-strong ${
              active ? "text-white" : "text-white/75 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-[9px] bg-white/[0.11] ring-1 ring-inset ring-white/10"
                transition={{ type: "spring", stiffness: 460, damping: 38 }}
              >
                <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-mint-strong shadow-[0_0_8px_rgba(110,231,200,0.65)]" />
              </motion.span>
            )}
            <Icon
              className={`relative size-4 shrink-0 transition-colors ${
                active ? "text-mint-strong" : "text-white/65 group-hover:text-white"
              }`}
              strokeWidth={1.9}
            />
            <span className="relative min-w-0 flex-1 truncate">{item.label}</span>
            {item.href === "/inbox" && needsHuman > 0 && (
              <span className="relative grid min-w-5 place-items-center rounded-full bg-[#fbbf24] px-1.5 text-[10px] font-bold leading-5 tabular-nums text-ink">
                {needsHuman > 9 ? "9+" : needsHuman}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function PartnerCard() {
  const { partners, partnerId, setPartnerId, loading, error, reload } = usePartner();

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/62">Mitra aktif</span>
        <span className="text-[10px] font-medium text-mint-strong/90">Demo</span>
      </div>
      {error ? (
        <button
          onClick={reload}
          className="flex w-full items-center justify-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.07] px-3 py-2 text-xs font-medium text-[#ffd5cf] transition hover:bg-white/10"
        >
          <RefreshCw className="size-3.5" />
          Muat ulang mitra
        </button>
      ) : (
        <AppSelect
          ariaLabel="Pilih mitra"
          items={partners.map((partner) => ({ id: partner.id, label: partner.name }))}
          value={partnerId}
          onChange={(id) => id && setPartnerId(id)}
          placeholder={loading ? "Memuat mitra…" : "Pilih mitra"}
          isDisabled={loading || partners.length === 0}
          className="w-full"
          triggerClassName="!h-9 !w-full !rounded-[9px] !border-white/15 !bg-white/[0.07] !text-[13px] !font-medium !text-white !shadow-none hover:!bg-white/[0.12] [&_*]:!text-white"
        />
      )}
    </div>
  );
}

const REALTIME: Record<RealtimeStatus, { label: string; dot: string; hint: string }> = {
  connected: { label: "Realtime aktif", dot: "bg-mint-strong", hint: "Pesan dan handoff muncul seketika." },
  connecting: { label: "Menyambungkan…", dot: "bg-[#fbbf24] animate-pulse", hint: "Sementara data diperbarui berkala." },
  failed: { label: "Mode berkala", dot: "bg-[#f87171]", hint: "Realtime terputus; data tetap diperbarui otomatis." },
  disabled: { label: "Pembaruan berkala", dot: "bg-white/55", hint: "Kunci Pusher belum diatur; memakai polling." },
};

function ConnectionStatus() {
  const status = useRealtimeStatus();
  const info = REALTIME[status];
  return (
    <div
      className="flex items-center gap-2 rounded-[9px] px-2.5 py-2 text-xs text-white/75"
      role="status"
      aria-live="polite"
      title={info.hint}
    >
      <span className={`size-2 shrink-0 rounded-full ${info.dot}`} />
      <span className="min-w-0 flex-1 truncate">{info.label}</span>
    </div>
  );
}

function SimulatorButton({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/chat"
      onClick={onNavigate}
      className="group flex items-center gap-2.5 rounded-[10px] border border-white/15 bg-white/[0.08] px-3 py-2.5 text-[13px] font-semibold text-white transition-colors hover:border-mint-strong/40 hover:bg-white/[0.13]"
    >
      <MessageCircle className="size-4 shrink-0 text-mint-strong" strokeWidth={2} />
      <span className="min-w-0 flex-1 truncate">Simulator pelanggan</span>
      <ArrowUpRight className="size-3.5 shrink-0 text-white/62 transition-transform group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-mint-strong" />
    </Link>
  );
}

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const { open: sidebarOpen } = useSidebar();
  return (
    <>
      <AppSidebar />
      <div
        className={`min-h-screen transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarOpen ? "lg:pl-[248px]" : "lg:pl-0"
        }`}
      >
        <main
          className={`mx-auto w-full max-w-[1440px] px-4 py-5 md:px-6 md:py-7 ${
            !sidebarOpen ? "lg:pt-16" : ""
          }`}
        >
          {children}
        </main>
      </div>
    </>
  );
}

export default function AppSidebar() {
  const { partnerId } = usePartner();
  const { open: sidebarOpen, toggle: toggleSidebar } = useSidebar();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [needsHuman, setNeedsHuman] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadQueue = useCallback(() => {
    if (!partnerId) return;
    api<unknown[]>(`/api/conversations?partnerId=${encodeURIComponent(partnerId)}&status=NEEDS_HUMAN`)
      .then((rows) => setNeedsHuman(rows.length))
      .catch(() => {});
  }, [partnerId]);

  useEffect(loadQueue, [loadQueue]);
  useInterval(loadQueue, 15000);
  useChannelEvents(partnerId ? `partner-${partnerId}-inbox` : null, ["conversation:updated"], loadQueue);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-white/10 bg-ink px-3.5 text-white lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            onClick={() => setOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/[0.06] text-white/85 transition hover:bg-white/12 hover:text-white"
          >
            <Menu className="size-4" />
          </button>
          <Link href="/dashboard" aria-label="SevaAI beranda" className="shrink-0">
            <Logo tone="dark" />
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Cari cepat"
            className="grid size-8 place-items-center rounded-lg border border-white/15 bg-white/[0.06] text-white/80 transition hover:bg-white/12 hover:text-white"
          >
            <Search className="size-4" />
          </button>
          {needsHuman > 0 && (
            <Link
              href="/inbox?status=NEEDS_HUMAN"
              aria-label={`${needsHuman} percakapan perlu CS`}
              className="inline-flex items-center gap-1 rounded-full bg-[#fbbf24] px-2 py-0.5 text-[11px] font-bold tabular-nums text-ink"
            >
              <Headset className="size-3" />
              {needsHuman > 9 ? "9+" : needsHuman}
            </Link>
          )}
          <Link
            href="/chat"
            aria-label="Buka simulator pelanggan"
            className="grid size-8 place-items-center rounded-lg border border-white/15 bg-white/[0.08] text-mint-strong transition hover:bg-white/15"
          >
            <MessageCircle className="size-4" />
          </Link>
        </div>
      </header>

      {/* Desktop floating icon-only reopen button when sidebar is closed */}
      <AnimatePresence>
        {!sidebarOpen && (
          <motion.button
            key="open-console-sidebar"
            type="button"
            onClick={toggleSidebar}
            initial={{ opacity: 0, x: -10, scale: 0.92 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -10, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            aria-label="Buka sidebar"
            title="Buka sidebar"
            className="fixed left-4 top-4 z-40 hidden size-9 items-center justify-center rounded-[10px] border border-border bg-surface/95 text-text-primary shadow-lift backdrop-blur-md transition-colors hover:border-accent/40 hover:text-accent lg:inline-flex"
          >
            <PanelLeftOpen className="size-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Desktop sidebar */}
      <motion.aside
        initial={false}
        animate={{ x: sidebarOpen ? 0 : -248, opacity: sidebarOpen ? 1 : 0.92 }}
        transition={{ type: "spring", stiffness: 360, damping: 38 }}
        aria-hidden={!sidebarOpen}
        className={`fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-white/10 bg-ink text-white lg:flex ${
          sidebarOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-white/[0.08] px-4">
          <Link href="/dashboard" aria-label="SevaAI beranda" className="min-w-0">
            <Logo tone="dark" />
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Tutup sidebar"
            title="Tutup sidebar"
            className="ml-auto grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-white/75 transition-colors hover:border-white/20 hover:bg-white/[0.12] hover:text-white"
          >
            <PanelLeftClose className="size-4" />
          </button>
        </div>

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4">
          <PartnerCard />

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="mt-3 flex h-9 w-full items-center gap-2 rounded-[9px] border border-white/10 bg-white/[0.04] px-2.5 text-xs text-white/70 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
          >
            <Search className="size-3.5 shrink-0 text-white/62" />
            <span className="flex-1 truncate text-left">Cari / perintah…</span>
            <span className="kbd-chip text-white/62">Ctrl K</span>
          </button>

          <div className="mt-5">
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/62">Ruang kerja</p>
            <NavList pathname={pathname} needsHuman={needsHuman} layoutId="sidebar-active" />
          </div>

          <div className="mt-5 border-t border-white/[0.08] pt-4">
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/62">Pintasan</p>
            <Link
              href="/inbox?status=NEEDS_HUMAN"
              className="flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[13px] font-medium text-white/75 transition hover:bg-white/[0.06] hover:text-white"
            >
              <Headset className="size-4 shrink-0 text-white/65" strokeWidth={1.9} />
              <span className="min-w-0 flex-1 truncate">Antrean butuh CS</span>
              {needsHuman > 0 && (
                <span className="grid min-w-5 place-items-center rounded-full bg-[#fbbf24] px-1.5 text-[10px] font-bold leading-5 tabular-nums text-ink">
                  {needsHuman > 9 ? "9+" : needsHuman}
                </span>
              )}
            </Link>
            <Link
              href="/chat"
              className="flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[13px] font-medium text-white/75 transition hover:bg-white/[0.06] hover:text-white"
            >
              <MessageCircle className="size-4 shrink-0 text-white/65" strokeWidth={1.9} />
              <span className="min-w-0 flex-1 truncate">Simulator pelanggan</span>
            </Link>
          </div>
        </div>

        <div className="shrink-0 space-y-1.5 border-t border-white/[0.08] p-3">
          <SimulatorButton />
          <ConnectionStatus />
        </div>
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden="true" />
            <motion.aside
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="absolute inset-y-0 left-0 flex w-[280px] max-w-[84vw] flex-col bg-ink text-white shadow-2xl"
            >
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
                <Logo tone="dark" />
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Tutup menu navigasi"
                  autoFocus
                  className="grid size-8 place-items-center rounded-lg border border-white/15 bg-white/[0.06] text-white/80 transition hover:bg-white/12 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-4">
                <PartnerCard />
                <p className="mb-1.5 mt-5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/62">Ruang kerja</p>
                <NavList
                  pathname={pathname}
                  needsHuman={needsHuman}
                  layoutId="sidebar-active-mobile"
                  onNavigate={() => setOpen(false)}
                />
                <div className="mt-5 border-t border-white/[0.08] pt-4">
                  <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/62">Pintasan</p>
                  <Link
                    href="/inbox?status=NEEDS_HUMAN"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[13px] font-medium text-white/75 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Headset className="size-4 shrink-0 text-white/65" strokeWidth={1.9} />
                    <span className="min-w-0 flex-1 truncate">Antrean butuh CS</span>
                    {needsHuman > 0 && (
                      <span className="grid min-w-5 place-items-center rounded-full bg-[#fbbf24] px-1.5 text-[10px] font-bold leading-5 tabular-nums text-ink">
                        {needsHuman > 9 ? "9+" : needsHuman}
                      </span>
                    )}
                  </Link>
                </div>
              </div>

              <div className="shrink-0 space-y-1.5 border-t border-white/[0.08] p-3">
                <SimulatorButton onNavigate={() => setOpen(false)} />
                <ConnectionStatus />
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </>
  );
}
