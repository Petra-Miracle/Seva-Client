"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ChevronRight,
  Headset,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageCircle,
  RadioTower,
  RefreshCw,
  Ticket,
  X,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api } from "@/lib/api";
import { useChannelEvents, useRealtimeStatus, type RealtimeStatus } from "@/lib/realtime";
import AppSelect from "@/components/ui/AppSelect";
import { Logo } from "@/components/layout/Logo";
import { SidebarToggle } from "@/components/layout/SidebarToggle";

const nav = [
  { href: "/dashboard", label: "Ringkasan", hint: "Metrik & tren", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", hint: "Percakapan masuk", icon: Inbox },
  { href: "/tickets", label: "Tiket", hint: "Keluhan pelanggan", icon: Ticket },
  { href: "/outages", label: "Gangguan area", hint: "Beri tahu sebelum lapor", icon: RadioTower },
  { href: "/campaigns", label: "Kampanye", hint: "Segmen & penawaran", icon: Megaphone },
  { href: "/knowledge", label: "Knowledge", hint: "FAQ & paket", icon: BookOpen },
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
            title={`${item.label} · ${item.hint}`}
            className={`group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm lg:collapsed:justify-center lg:collapsed:px-0 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-mint-strong ${
              active ? "text-white" : "text-white/60 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg bg-white/[0.08] ring-1 ring-inset ring-white/[0.06]"
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
            <Icon
              className={`relative size-4 shrink-0 transition-colors ${active ? "text-mint-strong" : "text-white/45 group-hover:text-white/80"}`}
              strokeWidth={1.75}
            />
            <span className="relative min-w-0 flex-1 truncate lg:collapsed:sr-only">{item.label}</span>
            {item.href === "/inbox" && needsHuman > 0 && (
              <span className="relative inline-flex items-center gap-1.5 text-xs tabular-nums text-[#ffc98f] lg:collapsed:absolute lg:collapsed:right-2 lg:collapsed:top-2">
                <span className="size-1.5 rounded-full bg-[#ffb86b] ring-[3px] ring-[#ffb86b]/20" />
                <span className="lg:collapsed:sr-only">{needsHuman > 9 ? "9+" : needsHuman}</span>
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
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs text-white/50">Mitra aktif</span>
        <span className="text-xs text-white/40">
          Data demo
        </span>
      </div>
      {error ? (
        <button
          onClick={reload}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-[#ffd5cf] transition-colors hover:bg-white/10"
        >
          <RefreshCw className="size-3.5" />
          Muat ulang mitra
        </button>
      ) : (
        <AppSelect
          ariaLabel="Pilih mitra"
          items={partners.map((partner) => partnerItem(partner.id, partner.name))}
          tone="dark"
          value={partnerId}
          onChange={(id) => id && setPartnerId(id)}
          placeholder={loading ? "Memuat mitra…" : "Pilih mitra"}
          isDisabled={loading || partners.length === 0}
          className="w-full"
          triggerClassName="!h-9 !w-full !border-white/10 !bg-white/[0.06] !text-xs !text-white !shadow-none hover:!bg-white/[0.1] [&_*]:!text-white"
        />
      )}
    </div>
  );
}

/**
 * Seeded partner names carry a "(data publik, demo)" suffix. The card already says "Data demo", so the
 * trigger shows the bare name and the list moves the source note to a quiet second line.
 */
function partnerItem(id: string, name: string) {
  const match = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (!match) return { id, label: name };
  const note = match[2].replace(/,?\s*demo\s*$/i, "").trim();
  return { id, label: match[1], description: note ? note.charAt(0).toUpperCase() + note.slice(1) : undefined };
}

const REALTIME: Record<RealtimeStatus, { label: string; dot: string; hint: string }> = {
  connected: { label: "Realtime terhubung", dot: "bg-mint-strong ring-[3px] ring-mint-strong/20", hint: "Pesan dan handoff muncul seketika." },
  connecting: { label: "Menyambungkan realtime…", dot: "bg-[#ffb86b]", hint: "Sementara data diperbarui berkala." },
  failed: { label: "Realtime tidak tersambung", dot: "bg-[#ff8a7a]", hint: "Data tetap diperbarui tiap beberapa detik." },
  disabled: { label: "Realtime tidak aktif", dot: "bg-white/40", hint: "Kunci Pusher belum diatur; memakai pembaruan berkala." },
};

function ConnectionStatus() {
  const status = useRealtimeStatus();
  const info = REALTIME[status];
  return (
    <div className="px-1 lg:collapsed:px-0" role="status" aria-live="polite" title={`${info.label}. ${info.hint}`}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 truncate text-xs text-white/60 lg:collapsed:h-4 lg:collapsed:justify-center">
          <span className={`size-1.5 shrink-0 rounded-full ${info.dot}`} />
          <span className="lg:collapsed:sr-only">{info.label}</span>
          <span className="sr-only">. {info.hint}</span>
        </p>
      </div>
    </div>
  );
}

function SimulatorCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/chat"
      onClick={onNavigate}
      title="Simulator pelanggan"
      className="group flex items-center gap-2.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2.5 text-white transition-colors hover:bg-white/[0.08] active:scale-[0.99] lg:collapsed:size-10 lg:collapsed:justify-center lg:collapsed:p-0"
    >
      <MessageCircle className="size-4 shrink-0 text-white/60" strokeWidth={1.75} />
      <span className="min-w-0 flex-1 lg:collapsed:sr-only">
        <span className="block text-sm font-medium leading-5">Simulator pelanggan</span>
        <span className="block truncate text-xs text-white/50">Coba chat sebagai pelanggan</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-white/40 transition-transform group-hover:translate-x-0.5 lg:collapsed:hidden" />
    </Link>
  );
}

export default function AppSidebar() {
  const { partnerId } = usePartner();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [needsHuman, setNeedsHuman] = useState(0);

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
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-ink px-4 text-white lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={() => setOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.06] text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Menu className="size-4" />
          </button>
          <Link href="/dashboard" aria-label="SevaAI beranda" className="shrink-0">
            <Logo tone="dark" />
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/chat"
            aria-label="Buka simulator pelanggan"
            className="grid size-9 place-items-center rounded-lg bg-white/[0.92] text-ink transition-colors hover:bg-white"
          >
            <MessageCircle className="size-4" />
          </Link>
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col lg:collapsed:w-16 overflow-hidden border-r border-white/10 bg-ink text-white lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-white/[0.08] pl-4 pr-3 lg:collapsed:justify-center lg:collapsed:px-0">
          <Link href="/dashboard" aria-label="SevaAI beranda" className="lg:collapsed:hidden">
            <Logo tone="dark" />
          </Link>
          <span className="ml-auto text-xs text-white/40 lg:collapsed:hidden">Konsol</span>
          <SidebarToggle />
        </div>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <div className="lg:collapsed:hidden">
            <PartnerCard />
          </div>

          <p className="mb-2 mt-6 px-2.5 text-xs text-white/40 lg:collapsed:hidden">Ruang kerja</p>
          <NavList pathname={pathname} needsHuman={needsHuman} layoutId="sidebar-active" />

          <div className="mt-6 space-y-0.5 lg:collapsed:mt-4 lg:collapsed:border-t lg:collapsed:border-white/[0.08] lg:collapsed:pt-4">
            <p className="mb-2 px-2.5 text-xs text-white/40 lg:collapsed:hidden">Pintasan</p>
            <Link
              href="/inbox?status=NEEDS_HUMAN"
              title="Antrean butuh CS"
              className="relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm lg:collapsed:justify-center lg:collapsed:px-0 text-white/60 transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              <Headset className="size-4 shrink-0 text-white/45" strokeWidth={1.75} />
              <span className="lg:collapsed:sr-only">Antrean butuh CS</span>
              {needsHuman > 0 && (
                <span className="ml-auto inline-flex items-center gap-1.5 text-xs tabular-nums text-[#ffc98f] lg:collapsed:absolute lg:collapsed:right-2 lg:collapsed:top-2">
                  <span className="hidden size-1.5 rounded-full bg-[#ffb86b] lg:collapsed:block" />
                  <span className="lg:collapsed:sr-only">{needsHuman > 9 ? "9+" : needsHuman}</span>
                </span>
              )}
            </Link>
          </div>
        </div>

        <div className="shrink-0 space-y-4 border-t border-white/[0.08] p-3 lg:collapsed:flex lg:collapsed:flex-col lg:collapsed:items-center lg:collapsed:px-0">
          <SimulatorCard />
          <ConnectionStatus />
        </div>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-ink/60" onClick={() => setOpen(false)} aria-hidden="true" />
            <motion.aside
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col overflow-hidden bg-ink text-white shadow-2xl"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
                <Logo tone="dark" />
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Tutup menu navigasi"
                  autoFocus
                  className="grid size-9 place-items-center rounded-lg border border-white/10 bg-white/[0.06] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-4">
                <PartnerCard />
                <p className="mb-2 mt-6 px-2.5 text-xs text-white/40">Ruang kerja</p>
                <NavList
                  pathname={pathname}
                  needsHuman={needsHuman}
                  layoutId="sidebar-active-mobile"
                  onNavigate={() => setOpen(false)}
                />
                <div className="mt-6" />
                <Link
                  href="/inbox?status=NEEDS_HUMAN"
                  onClick={() => setOpen(false)}
                  className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-white/60 transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  <Headset className="size-4 text-white/45" strokeWidth={1.75} />
                  Antrean butuh CS
                  {needsHuman > 0 && (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-xs tabular-nums text-[#ffc98f]">
                      {needsHuman > 9 ? "9+" : needsHuman}
                    </span>
                  )}
                </Link>
              </div>

              <div className="shrink-0 space-y-4 border-t border-white/[0.08] p-3">
                <SimulatorCard onNavigate={() => setOpen(false)} />
                <ConnectionStatus />
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
