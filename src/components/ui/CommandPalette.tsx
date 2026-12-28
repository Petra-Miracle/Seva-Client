"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Headset,
  Inbox,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  PanelLeft,
  QrCode,
  RadioTower,
  Search,
  Sparkles,
  Ticket,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useSidebar } from "@/hooks/useSidebar";
import { partnerLabel } from "@/lib/format";

type CommandItem = {
  id: string;
  group: "Navigasi" | "Aksi cepat" | "Mitra";
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
};

/**
 * Keyboard-first Command Palette (Ctrl+K / Cmd+K) for instant console navigation & partner switching.
 * Zero extra dependencies — built with Framer Motion + native keyboard navigation.
 */
export default function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { partners, partnerId, setPartnerId } = usePartner();
  const { toggle: toggleSidebar } = useSidebar();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };

    const base: CommandItem[] = [
      { id: "nav-dashboard", group: "Navigasi", label: "Ringkasan Dashboard", hint: "Metrik & tren", icon: <LayoutDashboard className="size-4" />, run: go("/dashboard") },
      { id: "nav-inbox", group: "Navigasi", label: "Inbox Percakapan", hint: "Konsol CS", icon: <Inbox className="size-4" />, run: go("/inbox") },
      { id: "nav-needs-human", group: "Aksi cepat", label: "Antrean butuh CS", hint: "Filter Perlu CS", icon: <Headset className="size-4" />, run: go("/inbox?status=NEEDS_HUMAN") },
      { id: "nav-tickets", group: "Navigasi", label: "Tiket Support", hint: "Keluhan pelanggan", icon: <Ticket className="size-4" />, run: go("/tickets") },
      { id: "nav-outages", group: "Navigasi", label: "Gangguan Area", hint: "Notifikasi proaktif", icon: <RadioTower className="size-4" />, run: go("/outages") },
      { id: "nav-campaigns", group: "Navigasi", label: "Kampanye", hint: "Segmen & template", icon: <Megaphone className="size-4" />, run: go("/campaigns") },
      { id: "nav-entry-points", group: "Navigasi", label: "Pintu masuk", hint: "QR & tautan WhatsApp", icon: <QrCode className="size-4" />, run: go("/entry-points") },
      { id: "nav-knowledge", group: "Navigasi", label: "Knowledge Base", hint: "FAQ & paket", icon: <BookOpen className="size-4" />, run: go("/knowledge") },
      { id: "act-chat", group: "Aksi cepat", label: "Buka Simulator Pelanggan", hint: "/chat", icon: <MessageCircle className="size-4" />, run: go("/chat") },
      { id: "act-opening", group: "Aksi cepat", label: "Putar Ulang Opening Intro", hint: "/", icon: <Sparkles className="size-4" />, run: go("/") },
      {
        id: "act-sidebar",
        group: "Aksi cepat",
        label: "Tampilkan / Sembunyikan Sidebar",
        hint: "Desktop",
        icon: <PanelLeft className="size-4" />,
        run: () => {
          toggleSidebar();
          onClose();
        },
      },
    ];

    const partnerItems: CommandItem[] = partners.map((p) => ({
      id: `partner-${p.id}`,
      group: "Mitra",
      label: partnerLabel(p.name),
      hint: p.id === partnerId ? "Aktif" : "Ganti mitra",
      icon: <Building2 className="size-4" />,
      run: () => {
        setPartnerId(p.id);
        onClose();
      },
    }));

    return [...base, ...partnerItems];
  }, [onClose, partnerId, partners, router, setPartnerId, toggleSidebar]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.hint?.toLowerCase().includes(q),
    );
  }, [items, query]);

  const safeIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (event.key === "Enter" && filtered[safeIndex]) {
        event.preventDefault();
        filtered[safeIndex].run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, onClose, open, safeIndex]);

  const groups = useMemo(() => {
    const map = new Map<string, Array<{ item: CommandItem; flatIndex: number }>>();
    filtered.forEach((item, flatIndex) => {
      const list = map.get(item.group) ?? [];
      list.push({ item, flatIndex });
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          <div className="absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden="true" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Palet perintah"
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 460, damping: 36 }}
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--overlay-shadow)]"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Search className="size-4 shrink-0 text-accent" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Cari halaman, aksi, atau ganti mitra…"
                className="min-w-0 flex-1 bg-transparent text-sm text-text-primary placeholder:text-[var(--field-placeholder)] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="kbd-chip text-text-secondary hover:text-text-primary"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-text-secondary">
                  Tidak ada perintah yang cocok dengan &ldquo;{query}&rdquo;.
                </p>
              ) : (
                groups.map(([groupName, entries]) => (
                  <div key={groupName} className="mb-2 last:mb-0">
                    <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-text-secondary">
                      {groupName}
                    </p>
                    {entries.map(({ item, flatIndex }) => {
                      const active = flatIndex === safeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={item.run}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${
                            active ? "bg-accent-soft text-accent-strong" : "text-text-primary hover:bg-surface-secondary"
                          }`}
                        >
                          <span className={active ? "text-accent" : "text-text-secondary"}>{item.icon}</span>
                          <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                          {item.hint && (
                            <span className={`shrink-0 text-xs ${active ? "text-accent-strong/80" : "text-text-secondary"}`}>
                              {item.hint}
                            </span>
                          )}
                          {active && <ArrowRight className="size-3.5 shrink-0 text-accent" />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface-secondary/60 px-4 py-2 text-[11px] text-text-secondary">
              <span className="flex items-center gap-2">
                <span className="kbd-chip">↑↓</span> pilih
                <span className="kbd-chip">↵</span> buka
              </span>
              <span>SevaAI Command</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
