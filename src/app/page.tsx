"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@heroui/react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  LayoutDashboard,
  MessageCircle,
  RadioTower,
  ShieldCheck,
  Sparkles,
  Wifi,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";

const ease = [0.22, 1, 0.36, 1] as const;

type PreviewStep = {
  id: string;
  sender: "CUSTOMER" | "AI" | "BOT";
  text: string;
  badge?: string;
};

const previewSequence: PreviewStep[] = [
  { id: "p1", sender: "CUSTOMER", text: "Halo, internet di rumah saya tiba-tiba mati dan lampu LOS merah." },
  { id: "p2", sender: "BOT", text: "Kami mendeteksi gangguan jalur fiber di area Kakak. Estimasi pulih 21.00 WITA.", badge: "Deteksi area otomatis" },
  { id: "p3", sender: "AI", text: "Tiket #A84F2C sudah dibuat otomatis. Kami kabari begitu jaringan kembali normal!", badge: "Asisten AI aktif" },
];

const highlights = [
  { icon: Zap, label: "Respon instan 24/7", detail: "Alur otomatis & AI memahami bahasa sehari-hari." },
  { icon: RadioTower, label: "Info gangguan proaktif", detail: "Ketahui status jaringan area sebelum melapor." },
  { icon: ShieldCheck, label: "Terhubung ke tim CS", detail: "Eskalasi mulus saat butuh penanganan manusia." },
];

export default function OpeningPage() {
  const [visibleCount, setVisibleCount] = useState(1);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setVisibleCount(2), 1300),
      window.setTimeout(() => setVisibleCount(3), 2700),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-ink text-white">
      {/* Animated atmospheric background (subtle, GPU-only transforms) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.5, 0.35] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-40 -top-40 size-[540px] rounded-full bg-[radial-gradient(circle,rgba(110,231,200,0.32),transparent_65%)] blur-2xl"
        />
        <motion.div
          animate={{ scale: [1.05, 0.96, 1.05], opacity: [0.22, 0.36, 0.22] }}
          transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-48 -right-40 size-[580px] rounded-full bg-[radial-gradient(circle,rgba(15,118,110,0.5),transparent_65%)] blur-2xl"
        />
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: "radial-gradient(rgba(184,241,223,0.45) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
      </div>

      {/* Top minimal bar */}
      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between px-5 sm:px-8 lg:px-12">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
          <Logo tone="dark" />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease }}>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white/85 transition-colors hover:border-mint-strong/40 hover:bg-white/[0.12] hover:text-white"
          >
            <LayoutDashboard className="size-3.5 text-mint-strong" />
            <span className="hidden sm:inline">Konsol mitra</span>
            <span className="sm:hidden">Konsol</span>
          </Link>
        </motion.div>
      </header>

      {/* Main cinematic hero */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          {/* Left: headline & guest CTA */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease }}
              className="inline-flex items-center gap-2 rounded-full border border-mint-strong/25 bg-mint-strong/10 px-3 py-1 text-xs font-medium text-mint-strong"
            >
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-mint-strong opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-mint-strong" />
              </span>
              Asisten Layanan Internet · Siap Membantu
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16, ease }}
              className="mt-5 font-heading text-[36px] font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[54px]"
            >
              Bantuan internet{" "}
              <span className="bg-gradient-to-r from-mint via-mint-strong to-[#38bdf8] bg-clip-text text-transparent">
                lebih cepat, hangat,
              </span>{" "}
              dan tanpa antre.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.28, ease }}
              className="mt-4 max-w-xl text-sm leading-6 text-white/75 sm:text-base sm:leading-7"
            >
              Cek cakupan pasang baru, lihat tagihan, atau lapor gangguan langsung lewat satu ruang chat cerdas. Jika perlu penanganan khusus, tim CS kami siap mengambil alih.
            </motion.p>

            {/* Primary CTA for guest users */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.38, ease }}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link href="/chat" className="group inline-flex w-full sm:w-auto">
                <Button
                  size="lg"
                  className="h-12 w-full rounded-xl bg-mint px-6 text-sm font-semibold text-ink shadow-[0_14px_34px_-12px_rgba(110,231,200,0.75)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:bg-white sm:w-auto"
                >
                  <MessageCircle className="size-4" />
                  Lanjut ke Room Chat
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Button>
              </Link>
              <span className="text-center text-xs text-white/62 sm:text-left">
                Mode tamu · tanpa perlu login
              </span>
            </motion.div>

            {/* 3 crisp highlights */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.48, ease }}
              className="mt-10 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-3"
            >
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Icon className="size-4 shrink-0 text-mint-strong" />
                      <span>{item.label}</span>
                    </div>
                    <p className="text-xs leading-5 text-white/62">{item.detail}</p>
                  </div>
                );
              })}
            </motion.div>
          </div>

          {/* Right: animated opening preview stage */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.25, ease }}
            className="relative"
          >
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] p-4 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:p-5">
              {/* Preview header */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-[10px] bg-mint/15 text-mint-strong ring-1 ring-mint-strong/25">
                    <Sparkles className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">SevaAI Assistant</p>
                    <p className="flex items-center gap-1.5 text-[11px] text-mint-strong">
                      <span className="size-1.5 rounded-full bg-mint-strong" />
                      Simulasi langsung
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-white/75">
                  <Wifi className="size-3 text-mint-strong" /> Online
                </span>
              </div>

              {/* Animated chat sequence */}
              <div className="mt-4 min-h-[250px] space-y-3">
                <AnimatePresence initial={false}>
                  {previewSequence.slice(0, visibleCount).map((msg) => {
                    const isCustomer = msg.sender === "CUSTOMER";
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 12, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.4, ease }}
                        className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}
                      >
                        <div className={`max-w-[88%] ${isCustomer ? "text-right" : ""}`}>
                          {!isCustomer && msg.badge && (
                            <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-mint-strong">
                              {msg.sender === "AI" ? <Sparkles className="size-3" /> : <Bot className="size-3" />}
                              {msg.badge}
                            </p>
                          )}
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-left text-[13px] leading-5 ${
                              isCustomer
                                ? "rounded-tr-sm bg-mint text-ink font-medium"
                                : msg.sender === "AI"
                                  ? "rounded-tl-sm border border-mint-strong/25 bg-accent/35 text-white"
                                  : "rounded-tl-sm border border-white/15 bg-white/[0.09] text-white/95"
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {visibleCount < previewSequence.length && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center gap-2 pl-1 pt-1 text-xs text-white/62"
                  >
                    <span className="flex items-center gap-1">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="size-1.5 rounded-full bg-mint-strong"
                          animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 0.85, repeat: Infinity, delay: i * 0.14 }}
                        />
                      ))}
                    </span>
                    SevaAI sedang memeriksa area…
                  </motion.div>
                )}
              </div>

              {/* Footer strip inside preview */}
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] text-white/70">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 shrink-0 text-mint-strong" />
                  Dukung teks, foto router &amp; voice note
                </span>
                <Link href="/chat" className="shrink-0 font-semibold text-mint-strong hover:underline">
                  Coba →
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Subtle footer */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-4 text-xs text-white/62 sm:px-8 lg:px-12">
        <span>SevaAI · Customer Service AI untuk ISP Lokal</span>
        <span>Halaman pembuka tamu — data simulasi</span>
      </footer>
    </div>
  );
}
