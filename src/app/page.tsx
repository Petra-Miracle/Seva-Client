"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "@heroui/react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  LayoutDashboard,
  MessageCircle,
  Pause,
  Play,
  RadioTower,
  TicketCheck,
  WifiOff,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/layout/Logo";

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
  const rep = reduced ? 0 : Infinity;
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

        {/* Animated illustration scene */}
        <div className="relative mt-5 flex h-[280px] flex-col justify-between sm:h-[300px]">
          <AnimatePresence mode="wait">
            {act === 0 && (
              <motion.div
                key="act-0"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.98 }}
                transition={{ duration: 0.4, ease }}
                className="flex h-full flex-col items-center justify-center"
              >
                {/* Thought bubble */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25, duration: 0.4, ease }}
                  className="mb-4 inline-flex items-center gap-2 rounded-2xl border border-[#f87171]/35 bg-[#f87171]/15 px-3.5 py-2 text-xs font-medium text-[#fecaca]"
                >
                  <WifiOff className="size-4 shrink-0 text-[#f87171]" />
                  &ldquo;Loh, internet tiba-tiba mati… lampu LOS merah!&rdquo;
                </motion.div>

                {/* Person + Laptop + Router SVG scene */}
                <svg viewBox="0 0 360 175" className="h-[168px] w-full max-w-[360px]" role="img" aria-label="Ilustrasi pengguna kebingungan dengan router LOS merah">
                  {/* Desk */}
                  <rect x="28" y="138" width="304" height="8" rx="4" fill="rgba(255,255,255,0.14)" />

                  {/* Person silhouette (left) */}
                  <g>
                    <motion.g
                      animate={{ y: [0, -2, 0] }}
                      transition={{ duration: 2.6, repeat: rep, ease: "easeInOut" }}
                    >
                      <circle cx="96" cy="58" r="21" fill="#e2f3ef" />
                      <path d="M74 56c0-14 10-24 22-24 13 0 22 9 22 22-5-5-11-7-19-7-10 0-18 3-25 9z" fill="#147d70" />
                      {/* Concerned brows */}
                      <path d="M88 57h4M100 57h4" stroke="#092c35" strokeWidth="2" strokeLinecap="round" />
                      <path d="M90 66c3-2 9-2 12 0" stroke="#092c35" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                    </motion.g>
                    {/* Torso */}
                    <path d="M62 138c2-34 15-52 34-52s32 18 34 52z" fill="#147d70" />
                    {/* Arm reaching toward laptop */}
                    <path d="M118 105l34 22" stroke="#147d70" strokeWidth="12" strokeLinecap="round" />
                    <circle cx="152" cy="127" r="6" fill="#e2f3ef" />
                  </g>

                  {/* Laptop (center) */}
                  <g>
                    <rect x="148" y="88" width="84" height="50" rx="6" fill="#15323a" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
                    <rect x="155" y="95" width="70" height="36" rx="3" fill="#092c35" />
                    {/* Loading/disconnected icon inside laptop */}
                    <circle cx="190" cy="113" r="10" fill="rgba(248,113,113,0.18)" />
                    <path d="M186 109l8 8M194 109l-8 8" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
                    <rect x="136" y="135" width="108" height="6" rx="3" fill="rgba(255,255,255,0.3)" />
                  </g>

                  {/* Router with blinking red LOS light (right) */}
                  <g>
                    <line x1="274" y1="88" x2="269" y2="54" stroke="rgba(255,255,255,0.45)" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="306" y1="88" x2="311" y2="54" stroke="rgba(255,255,255,0.45)" strokeWidth="3.5" strokeLinecap="round" />
                    <rect x="260" y="108" width="60" height="30" rx="6" fill="#1a3c45" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
                    <circle cx="274" cy="123" r="3" fill="#8fe4cc" opacity="0.7" />
                    <circle cx="286" cy="123" r="3" fill="rgba(255,255,255,0.25)" />
                    {/* Blinking red LOS LED + ping ring */}
                    <motion.circle
                      cx="302"
                      cy="123"
                      r="9"
                      fill="none"
                      stroke="#f87171"
                      strokeWidth="2"
                      animate={{ r: [4, 13], opacity: [0.9, 0] }}
                      transition={{ duration: 1.1, repeat: rep }}
                    />
                    <motion.circle
                      cx="302"
                      cy="123"
                      r="3.8"
                      fill="#f87171"
                      animate={{ opacity: [1, 0.25, 1] }}
                      transition={{ duration: 0.7, repeat: rep }}
                    />
                    {/* Broken signal arcs */}
                    <motion.path
                      d="M277 45a18 18 0 0 1 26 0"
                      fill="none"
                      stroke="#f87171"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeDasharray="4 4"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 1.1, repeat: rep }}
                    />
                  </g>
                </svg>

                <p className="mt-1 text-xs text-white/62">
                  Sinyal fiber terputus · LOS merah aktif
                </p>
              </motion.div>
            )}

            {act === 1 && (
              <motion.div
                key="act-1"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.98 }}
                transition={{ duration: 0.4, ease }}
                className="flex h-full flex-col justify-center gap-4"
              >
                <div className="flex items-center justify-between text-xs text-white/70">
                  <span className="inline-flex items-center gap-1.5 font-medium text-white">
                    <MessageCircle className="size-4 text-mint-strong" />
                    Pelanggan membuka SevaAI
                  </span>
                  <span className="text-[11px] text-mint-strong">Mengirim pesan…</span>
                </div>

                {/* Animated typing bubble */}
                <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-mint px-4 py-3 text-sm font-medium leading-6 text-ink shadow-lg">
                  <TypewriterText key="typer" text={TYPED_QUERY} active={act === 1} reduced={reduced} />
                </div>

                {/* Signal pulse flying from customer message to SevaAI */}
                <div className="relative flex items-center justify-between px-4 py-3">
                  <span className="grid size-10 place-items-center rounded-xl border border-white/15 bg-white/[0.08] text-xs font-semibold text-white">
                    Anda
                  </span>
                  <div className="relative mx-3 h-px flex-1 bg-white/15">
                    <motion.span
                      animate={{ left: ["0%", "96%"], opacity: [0, 1, 0] }}
                      transition={{ duration: 1.05, repeat: rep, ease: "easeInOut" }}
                      className="absolute -top-1 size-2 rounded-full bg-mint-strong"
                    />
                  </div>
                  <span className="grid size-10 place-items-center rounded-xl border border-mint-strong/40 bg-mint-strong/15 text-mint-strong">
                    <LogoMark tone="dark" className="h-5 w-auto" />
                  </span>
                </div>

                {/* Bot thinking card */}
                <div className="flex items-center gap-2.5 self-start rounded-2xl rounded-tl-sm border border-white/15 bg-white/[0.08] px-4 py-2.5 text-xs text-white/85">
                  <Bot className="size-4 text-mint-strong" />
                  <span>Memeriksa status gangguan di area Kakak</span>
                  <span className="flex items-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="size-1 rounded-full bg-mint-strong"
                        animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 0.75, repeat: rep, delay: i * 0.14 }}
                      />
                    ))}
                  </span>
                </div>
              </motion.div>
            )}

            {act === 2 && (
              <motion.div
                key="act-2"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.98 }}
                transition={{ duration: 0.4, ease }}
                className="flex h-full flex-col justify-center gap-3"
              >
                {/* Outage detection card */}
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.12, duration: 0.4, ease }}
                  className="rounded-xl border border-[#fbbf24]/30 bg-[#fbbf24]/10 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#fde68a]">
                      <RadioTower className="size-3.5" /> Gangguan area terdeteksi
                    </span>
                    <span className="rounded-full bg-[#fbbf24]/20 px-2 py-0.5 text-[10px] font-semibold text-[#fde68a]">
                      Sedang ditangani
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-white">Kabel fiber jalur utama — Estimasi pulih 21.00 WITA</p>
                </motion.div>

                {/* Auto ticket card */}
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.36, duration: 0.4, ease }}
                  className="rounded-xl border border-mint-strong/35 bg-accent/35 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-mint-strong">
                      <TicketCheck className="size-3.5" /> Tiket otomatis dibuat
                    </span>
                    <span className="font-mono text-xs font-semibold text-white">#A84F2C</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-white/85">
                    Anda akan langsung diberi tahu begitu jaringan kembali normal — tanpa perlu menunggu antrean CS.
                  </p>
                </motion.div>

                {/* Resolved confirmation */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.65, duration: 0.35, ease }}
                  className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] py-2 text-xs font-medium text-mint-strong"
                >
                  <CheckCircle2 className="size-4" />
                  Siap? Membuka ruang chat langsung…
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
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
