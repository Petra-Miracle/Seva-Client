"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "@heroui/react";
import {
  ArrowRight,
  Bot,
  LayoutDashboard,
  MessageCircle,
  Pause,
  Play,
  RadioTower,
  TicketCheck,
  WifiOff,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";

const OpeningScene3D = dynamic(() => import("@/components/opening/OpeningScene3D"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[300px] w-full place-items-center sm:h-[340px]">
      <div className="size-10 animate-spin rounded-full border-2 border-white/15 border-t-mint-strong" />
    </div>
  ),
});

const ease = [0.22, 1, 0.36, 1] as const;
const INTRO_SEEN_KEY = "seva:introSeen";

/** Duration per act (ms) and total auto-redirect countdown. */
const ACT_DURATION = 2600;
const ACTS = [
  {
    id: 0,
    label: "Gangguan terdeteksi",
    title: "Internet tiba‑tiba terputus?",
    subtitle: "Lampu LOS merah menyala di router. Pelanggan tak perlu bingung mencari nomor CS.",
    chip: "Babak 1 · Kendala",
  },
  {
    id: 1,
    label: "Tanya ke SevaAI",
    title: "Cukup ceritakan lewat chat",
    subtitle: "Tulis keluhan dengan bahasa sehari-hari, kirim foto router, atau rekam voice note.",
    chip: "Babak 2 · Melapor",
  },
  {
    id: 2,
    label: "Solusi otomatis",
    title: "Gangguan dicek, tiket langsung dibuat",
    subtitle: "SevaAI mendeteksi gangguan sekitar dan langsung membuat tiket tanpa antre.",
    chip: "Babak 3 · Ditangani",
  },
] as const;

const TOTAL_MS = ACT_DURATION * ACTS.length;
const TYPED_QUERY = "Halo, internet rumah saya mati & lampu LOS merah.";

function TypewriterText({ text, active, reduced }: { text: string; active: boolean; reduced: boolean }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!active || reduced) return;
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          window.clearInterval(id);
          return c;
        }
        return c + 1;
      });
    }, 34);
    return () => window.clearInterval(id);
  }, [active, text, reduced]);

  const shown = !active || reduced ? text : text.slice(0, count);
  const typing = active && !reduced && count < text.length;

  return (
    <span>
      {shown}
      {typing && (
        <motion.span
          animate={{ opacity: [1, 0, 1] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          className="ml-0.5 inline-block h-3.5 w-[2px] align-middle bg-mint-strong"
        />
      )}
    </span>
  );
}

/** Custom illustrated 3-act SVG + UI storytelling stage. */
function StoryStage({
  act,
  reduced,
  elapsed,
  onJumpAct,
}: {
  act: number;
  reduced: boolean;
  elapsed: number;
  onJumpAct: (index: number) => void;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f2b31] p-5 shadow-[0_24px_60px_-28px_rgb(0_0_0/0.55)] sm:p-6">
        {/* Top stage chrome */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-white/80">
            <span
              className={`size-1.5 rounded-full ${
                act === 0 ? "bg-[#f87171]" : act === 1 ? "bg-[#fbbf24]" : "bg-mint-strong"
              }`}
            />
            {ACTS[act].chip}
          </span>
        </div>

        {/* 3D scene + act context */}
        <div className="relative mt-5">
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0b1f24]">
            <OpeningScene3D act={act as 0 | 1 | 2} reduced={reduced} />
          </div>

          <div className="mt-3 min-h-[88px]">
            <AnimatePresence mode="wait">
              {act === 0 && (
                <motion.div
                  key="act-0"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease }}
                  className="space-y-2.5"
                >
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#f87171]/35 bg-[#f87171]/12 px-3 py-2 text-xs font-medium text-[#fecaca]">
                    <WifiOff className="size-4 shrink-0 text-[#f87171]" />
                    <span>&ldquo;Loh, internet tiba-tiba mati… lampu LOS merah!&rdquo;</span>
                  </div>
                  <p className="text-xs text-white/62">Sinyal fiber terputus · LOS merah aktif</p>
                </motion.div>
              )}

              {act === 1 && (
                <motion.div
                  key="act-1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease }}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-white/70">
                    <span className="inline-flex items-center gap-1.5 font-medium text-white">
                      <MessageCircle className="size-3.5 text-mint-strong" />
                      Pelanggan membuka SevaAI
                    </span>
                    <span className="text-mint-strong">Mengirim pesan…</span>
                  </div>
                  <div className="rounded-2xl rounded-tr-sm bg-mint px-3.5 py-2.5 text-sm font-medium leading-6 text-ink shadow-lg">
                    <TypewriterText key="typer" text={TYPED_QUERY} active={act === 1} reduced={reduced} />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-white/60">
                    <Bot className="size-3.5 text-mint-strong" />
                    <span>SevaAI memeriksa status gangguan di area Kakak…</span>
                  </div>
                </motion.div>
              )}

              {act === 2 && (
                <motion.div
                  key="act-2"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease }}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  <div className="rounded-xl border border-[#fbbf24]/30 bg-[#fbbf24]/10 p-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#fde68a]">
                      <RadioTower className="size-3.5" /> Gangguan area terdeteksi
                    </span>
                    <p className="mt-1 text-xs leading-5 text-white/85">Kabel fiber jalur utama · Estimasi pulih 21.00 WITA</p>
                  </div>
                  <div className="rounded-xl border border-mint-strong/35 bg-accent/35 p-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-mint-strong">
                      <TicketCheck className="size-3.5" /> Tiket #A84F2C dibuat
                    </span>
                    <p className="mt-1 text-xs leading-5 text-white/85">Pelanggan diberi tahu otomatis saat jaringan normal.</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom act stepper */}
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
          {ACTS.map((item) => {
            const active = act === item.id;
            const passed = act > item.id;
            const actElapsed = elapsed - item.id * ACT_DURATION;
            const fillPct = passed ? 100 : active ? Math.min(100, Math.max(0, (actElapsed / ACT_DURATION) * 100)) : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onJumpAct(item.id)}
                aria-label={`Ke babak: ${item.label}`}
                aria-current={active ? "step" : undefined}
                className="rounded-sm text-left transition-opacity hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-mint-strong/70"
              >
                <div className="h-1 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-mint-strong transition-[width] duration-200"
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
                <p className={`mt-1.5 truncate text-[11px] font-medium ${active ? "text-white" : "text-white/55"}`}>
                  {item.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function OpeningPage() {
  const router = useRouter();
  const reducedMotion = useReducedMotion() ?? false;
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(INTRO_SEEN_KEY) === "1";
    } catch {
      return false;
    }
  });
  const lastTick = useRef<number | null>(null);

  // Reduced motion disables auto-advance; manual jump still works.
  const effectivePaused = paused || reducedMotion;
  const act = Math.min(ACTS.length - 1, Math.floor(elapsed / ACT_DURATION));
  const progressPct = Math.min(100, (elapsed / TOTAL_MS) * 100);

  const markSeen = useCallback(() => {
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const goChat = useCallback(() => {
    markSeen();
    router.push("/chat");
  }, [router, markSeen]);

  useEffect(() => {
    if (effectivePaused) {
      lastTick.current = null;
      return;
    }
    lastTick.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const delta = now - (lastTick.current ?? now);
      lastTick.current = now;
      setElapsed((prev) => {
        const next = prev + delta;
        if (next >= TOTAL_MS) {
          window.clearInterval(id);
          return TOTAL_MS;
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [effectivePaused]);

  useEffect(() => {
    if (elapsed >= TOTAL_MS && !effectivePaused) {
      markSeen();
      const redirectTimer = window.setTimeout(() => router.push("/chat"), 220);
      return () => window.clearTimeout(redirectTimer);
    }
  }, [elapsed, effectivePaused, router, markSeen]);

  // Pause when the tab is hidden so elapsed time doesn't jump on return.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const jumpToAct = (index: number) => {
    setElapsed(index * ACT_DURATION);
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-ink text-white">

      {/* Top minimal bar */}
      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between px-5 sm:px-8 lg:px-12">
        <Logo tone="dark" />
        <div className="flex items-center gap-2">
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={effectivePaused ? "Lanjutkan animasi" : "Jeda animasi"}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-white/85 transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              {effectivePaused ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5" />}
              <span className="hidden sm:inline">{effectivePaused ? "Putar" : "Jeda"}</span>
            </button>
          )}
          <Link
            href="/dashboard"
            onClick={() => {
              markSeen();
              setPaused(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-white/85 transition-colors hover:border-mint-strong/40 hover:bg-white/[0.12] hover:text-white"
          >
            <LayoutDashboard className="size-3.5 text-mint-strong" />
            <span className="hidden sm:inline">Konsol mitra</span>
            <span className="sm:hidden">Konsol</span>
          </Link>
        </div>
      </header>

      {/* Main storytelling layout */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-center px-5 py-6 sm:px-8 lg:px-12">
        <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
          {/* Left: Dynamic copy synchronized with act */}
          <div>
            <div className="mb-5 flex items-center gap-1.5">
              {ACTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToAct(item.id)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                    act === item.id
                      ? "bg-white/[0.14] text-white"
                      : "text-white/55 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  0{item.id + 1}
                </button>
              ))}
              <span className="ml-2 text-xs text-white/62">
                {effectivePaused
                  ? "Dijeda"
                  : `Otomatis masuk chat dalam ${Math.max(1, Math.ceil((TOTAL_MS - elapsed) / 1000))} dtk`}
              </span>
            </div>

            <div className="min-h-[148px] sm:min-h-[164px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={act}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.35, ease }}
                >
                  <h1 className="text-balance font-heading text-[34px] font-medium leading-[1.1] tracking-tight text-white sm:text-5xl">
                    {ACTS[act].title}
                  </h1>
                  <p className="mt-4 max-w-lg text-sm leading-6 text-white/75 sm:text-base sm:leading-7">
                    {ACTS[act].subtitle}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                size="lg"
                onPress={goChat}
                className="group h-11 rounded-xl bg-mint px-5 text-sm font-medium text-ink transition-colors hover:bg-white active:scale-[0.98]"
              >
                <MessageCircle className="size-4" />
                Mulai chat
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
              <span className="text-center text-xs text-white/62 sm:text-left">
                Tanpa daftar, langsung sebagai pelanggan demo
              </span>
            </div>
          </div>

          {/* Right: Illustrated 3-act interactive story stage */}
          <StoryStage act={act} reduced={reducedMotion} elapsed={elapsed} onJumpAct={jumpToAct} />
        </div>
      </main>

      {/* Bottom full-width auto-advance progress bar */}
      <footer className="relative z-10 border-t border-white/[0.08] px-5 py-3.5 sm:px-8 lg:px-12">
        <div className="mb-2 flex items-center justify-between text-[11px] text-white/62">
          <span>SevaAI · asisten purna jual internet rumah</span>
          <button type="button" onClick={goChat} className="font-medium text-white/80 hover:text-white">
            Lewati intro
          </button>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-mint-strong"

            style={{ width: `${progressPct}%` }}
            transition={{ ease: "linear", duration: 0.06 }}
          />
        </div>
      </footer>
    </div>
  );
}
