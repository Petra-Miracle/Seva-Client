"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, AvatarFallback, Button, Input, Spinner } from "@heroui/react";
import {
  ArrowLeft,
  ArrowUp,
  Bot,
  Check,
  ChevronRight,
  CircleHelp,
  Headset,
  Mic,
  Paperclip,
  Plus,
  ReceiptText,
  RefreshCw,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Square,
  LockKeyhole,
  UserRound,
  Wifi,
  X,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage, isAbort } from "@/lib/api";
import { clock, CONVERSATION_STATUS, maskedNote, SENDER_HINT, senderLabel } from "@/lib/format";
import { useChannelEvents } from "@/lib/realtime";
import { SidebarToggle } from "@/components/layout/SidebarToggle";
import { Logo, LogoMark } from "@/components/layout/Logo";
import AppSelect from "@/components/ui/AppSelect";
import Pill from "@/components/ui/Pill";
import RichContent, { isRich, type ChatAction, type ChatMessage } from "@/components/chat/RichContent";

const profiles = [
  { id: "baru", label: "Pelanggan baru", hint: "Belum berlangganan" },
  { id: "aktif", label: "Pelanggan aktif", hint: "Punya paket & tagihan" },
  { id: "pasif", label: "Pelanggan pasif", hint: "Lama tidak aktif" },
];

type Suggestion = { label: string; detail: string; icon: React.ReactNode; tone: string; send?: string; action?: ChatAction };

const suggestions: Suggestion[] = [
  { label: "Pasang internet baru", detail: "Cek cakupan & pilih paket", icon: <Rocket className="size-4" />, tone: "bg-surface-tertiary text-text-secondary", action: { button: "menu", label: "Saya mau pasang internet baru" } },
  { label: "Cek tagihan", detail: "Lihat tagihan terbaru", icon: <ReceiptText className="size-4" />, tone: "bg-surface-tertiary text-text-secondary", send: "Cek tagihan saya" },
  { label: "Lapor gangguan", detail: "Internet lambat atau mati", icon: <Wifi className="size-4" />, tone: "bg-surface-tertiary text-text-secondary", send: "Internet saya gangguan, tidak bisa connect" },
  { label: "Tanya lainnya", detail: "Tulis pertanyaan sendiri", icon: <CircleHelp className="size-4" />, tone: "bg-surface-tertiary text-text-secondary" },
];

/**
 * What the bot is most likely doing for this message, shown while the reply is on its way. The server
 * decides the real flow; this mirrors its routing for buttons and the common topics in free text.
 */
function describeWork(body: { text?: string; button?: string; media?: "image" | "audio" }) {
  if (body.media === "image") return "menganalisis foto Kakak";
  if (body.media === "audio") return "mendengarkan voice note Kakak";
  const b = body.button ?? "";
  if (b) {
    if (/^(cek_tagihan|intent_(BILLING_STATUS|PAYMENT_HOW))$/.test(b)) return "memeriksa tagihan Kakak";
    if (/^intent_(OUTAGE_REPORT|SLOW_INTERNET)$|^outage_down_/.test(b)) return "mengecek gangguan di area Kakak";
    if (b === "cek_cakupan") return "mengecek cakupan area";
    if (b === "lihat_paket" || b === "menu" || b.startsWith("select_pkg_")) return "menyiapkan pilihan paket";
    if (b === "confirm_order") return "menyimpan jadwal pemasangan";
    if (b === "talk_cs") return "menghubungkan ke tim CS";
    if (b.startsWith("csat_") || b.startsWith("outage_ok_")) return "mencatat jawaban Kakak";
  }
  const t = (body.text ?? "").toLowerCase();
  if (/tagihan|bayar|lunas|invoice|jatuh tempo/.test(t)) return "memeriksa tagihan Kakak";
  if (/mati|gangguan|lemot|lambat|putus|lampu|router|modem|\blos\b|wifi|sinyal/.test(t)) return "mengecek gangguan di area Kakak";
  if (/paket|harga|pasang|promo|biaya/.test(t)) return "mencari info paket";
  if (/\b(cs|admin|manusia|operator)\b/.test(t)) return "menghubungkan ke tim CS";
  return "membaca pesan Kakak";
}

function TypingDots() {
  return (
    <span className="flex items-center gap-1" aria-label="SevaAI sedang mengetik">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-accent"
          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

function BotAvatar({ sender }: { sender: string }) {
  if (sender === "AGENT") {
    return (
      <Avatar size="sm" className="mb-5 shrink-0 bg-ink text-white">
        <AvatarFallback><Headset className="size-4" /></AvatarFallback>
      </Avatar>
    );
  }
  return (
    <Avatar size="sm" className="mb-5 shrink-0 bg-ink text-mint-strong">
      <AvatarFallback>{sender === "AI" ? <Sparkles className="size-4" /> : <Bot className="size-4" />}</AvatarFallback>
    </Avatar>
  );
}

/** A promo keeps its "Berhenti promo" button live even after newer messages (opt-out must always work). */
const isPromo = (message: ChatMessage) => (message.payload as { category?: string } | undefined)?.category === "MARKETING";

type SessionResponse = { conversation: { id: string }; customer?: { customerNumber?: string } };

/**
 * The simulated customer's demo ID. Its last 4 digits answer the bot's security question (Fase 2.2),
 * shown here so testers know the answer.
 */
function DemoCustomerId({ customerNumber, tone }: { customerNumber: string; tone: "dark" | "light" }) {
  const digits = customerNumber.replace(/\D/g, "");
  const head = customerNumber.slice(0, customerNumber.length - 4);
  const tail = digits.slice(-4);
  const dark = tone === "dark";
  return (
    <div className={dark ? "mt-3 rounded-lg border border-white/[0.08] px-2.5 py-2" : "mt-5 rounded-xl border border-border bg-surface-secondary p-3"}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs ${dark ? "text-white/50" : "font-medium text-text-primary"}`}>ID pelanggan</span>
        <span className={`text-xs ${dark ? "text-white/40" : "text-text-secondary"}`}>Data demo</span>
      </div>
      <p className={`mt-1 font-mono text-sm tabular-nums ${dark ? "text-white/60" : "text-text-secondary"}`}>
        {head}
        <span className={dark ? "font-medium text-white" : "font-medium text-text-primary"}>{tail}</span>
      </p>
      <p className={`mt-1 text-xs leading-5 ${dark ? "text-white/40" : "text-text-secondary"}`}>Ketik {tail} saat SevaAI meminta 4 digit terakhir.</p>
    </div>
  );
}

export default function ChatPage() {
  const { partnerId } = usePartner();
  return <Chat key={partnerId} />;
}

const nowIso = () => new Date().toISOString();

function Chat() {
  const { partnerId, setPartnerId, partners, loading: partnersLoading, error: partnerError, reload: reloadPartners } = usePartner();
  const [session, setSession] = useState<{ partnerId: string; id: string; customerNumber?: string } | null>(null);
  const [sessionFailure, setSessionFailure] = useState<{ partnerId: string; message: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState("BOT");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [profile, setProfile] = useState("baru");
  const [recording, setRecording] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [working, setWorking] = useState("membaca pesan Kakak");
  const [highlight, setHighlight] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingSeq = useRef(0);
  const conversationId = session?.partnerId === partnerId ? session.id : null;
  const customerNumber = conversationId ? session?.customerNumber ?? null : null;
  const visibleMessages = useMemo(() => (conversationId ? messages : []), [conversationId, messages]);
  const creatingSession = Boolean(partnerId && !conversationId && sessionFailure?.partnerId !== partnerId);

  const createSession = useCallback(
    async (nextProfile: string) => {
      if (!partnerId) return;
      setProfile(nextProfile);
      setSession(null);
      setSessionFailure(null);
      setError(null);
      setStatus("BOT");
      try {
        const response = await api<SessionResponse>("/api/chat/sessions", {
          method: "POST",
          body: JSON.stringify({ partnerId, profile: nextProfile }),
        });
        setMessages([]);
        setSession({ partnerId, id: response.conversation.id, customerNumber: response.customer?.customerNumber });
      } catch (cause) {
        const message = errorMessage(cause, "Percakapan baru gagal dibuat.");
        setSessionFailure({ partnerId, message });
        setError(message);
      }
    },
    [partnerId],
  );

  // First session for this partner (the component is keyed by partner, so state starts clean).
  useEffect(() => {
    if (!partnerId) return;
    const controller = new AbortController();
    api<SessionResponse>("/api/chat/sessions", {
      method: "POST",
      body: JSON.stringify({ partnerId, profile: "baru" }),
      signal: controller.signal,
    }).then(
      (response) => setSession({ partnerId, id: response.conversation.id, customerNumber: response.customer?.customerNumber }),
      (cause: unknown) => {
        if (isAbort(cause)) return;
        const message = errorMessage(cause, "Percakapan baru gagal dibuat.");
        setSessionFailure({ partnerId, message });
        setError(message);
      },
    );
    return () => controller.abort();
  }, [partnerId]);

  const refresh = useCallback(async (id: string) => {
    const response = await api<{ status: string; messages?: ChatMessage[] }>(`/api/conversations/${id}`);
    setMessages((current) => {
      const next = response.messages || [];
      // Avoid re-renders when nothing changed (polling).
      return next.length === current.length && next.at(-1)?.id === current.at(-1)?.id ? current : next;
    });
    setStatus(response.status);
  }, []);

  // Poll so CS replies from the inbox and campaign messages show up here.
  useInterval(() => {
    if (conversationId && !sending) void refresh(conversationId).catch(() => {});
  }, conversationId ? 3500 : null);

  // Realtime: CS replies, outage notices and campaign messages appear at once (polling stays as fallback).
  useChannelEvents(conversationId ? `conversation-${conversationId}` : null, ["message:new", "conversation:status"], () => {
    if (conversationId && !sending) void refresh(conversationId).catch(() => {});
  });

  // Follow the newest message; with no messages yet keep the welcome at the top, otherwise a
  // short phone screen scrolled past the heading ("Ada yang bisa kami bantu?" cut off).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (visibleMessages.length === 0) el.scrollTo({ top: 0 });
    else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [visibleMessages, sending]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useInterval(() => setRecording((s) => (s == null ? s : s + 1)), recording != null ? 1000 : null);

  const post = async (body: Record<string, string>) => {
    if (!conversationId || sending) return;
    setSending(true);
    setWorking(describeWork(body));
    setError(null);
    // Show the customer's bubble right away; the server copy replaces it on refresh.
    const pendingId = `pending-${++pendingSeq.current}`;
    const shown = body.text ?? body.label;
    if (shown) {
      setMessages((current) => [...current, { id: pendingId, sender: "CUSTOMER", type: "TEXT", content: shown, createdAt: nowIso() }]);
    }
    try {
      await api(`/api/chat/${conversationId}/messages`, { method: "POST", body: JSON.stringify(body) });
      await refresh(conversationId);
      return true;
    } catch (cause) {
      setMessages((current) => current.filter((m) => m.id !== pendingId));
      setError(errorMessage(cause, "Pesan gagal dikirim."));
      return false;
    } finally {
      setSending(false);
    }
  };

  const sendText = async (value?: string) => {
    const message = (value ?? text).trim();
    if (!message) return;
    if (value === undefined) setText("");
    const ok = await post({ text: message });
    if (!ok && value === undefined) setText(message);
  };

  const sendAction = (action: ChatAction) => void post({ button: action.button, label: action.label });

  const sendMedia = async (file: File) => {
    if (!conversationId || sending) return;
    setSending(true);
    setWorking(describeWork({ media: file.type.startsWith("image") ? "image" : "audio" }));
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await api(`/api/chat/${conversationId}/media`, { method: "POST", body: formData });
      await refresh(conversationId);
    } catch (cause) {
      setError(errorMessage(cause, "Lampiran gagal dikirim."));
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunks.current = [];
      recorder.ondataavailable = (event) => chunks.current.push(event.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const file = new File([new Blob(chunks.current, { type: "audio/webm" })], "voice.webm", { type: "audio/webm" });
        await sendMedia(file);
      };
      recorder.start();
      mediaRecorder.current = recorder;
      setRecording(0);
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause, "Mikrofon tidak dapat diakses."));
    }
  };

  const stopRecording = () => {
    mediaRecorder.current?.stop();
    setRecording(null);
  };

  const submitMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendText();
  };

  /** History item: scroll the message into view and flash it briefly. */
  const jumpTo = (id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlight(id);
    window.setTimeout(() => setHighlight((current) => (current === id ? null : current)), 1600);
  };

  const pickSuggestion = (s: Suggestion) => {
    if (s.action) sendAction(s.action);
    else if (s.send) void sendText(s.send);
    else inputRef.current?.focus();
  };

  const partnerName = partners.find((partner) => partner.id === partnerId)?.name || "Pilih mitra";
  const statusInfo = CONVERSATION_STATUS[status] ?? CONVERSATION_STATUS.BOT;
  const headerSubtitle = creatingSession
    ? "Menyiapkan percakapan…"
    : !conversationId
      ? sessionFailure?.partnerId === partnerId
        ? "Percakapan gagal disiapkan"
        : "Pilih mitra untuk memulai"
      : status === "NEEDS_HUMAN"
        ? "Menghubungkan ke tim CS…"
        : status === "HUMAN"
          ? "Dilayani tim CS"
          : status === "CLOSED"
            ? "Percakapan selesai"
            : "Asisten virtual · online";
  const lastBotIndex = visibleMessages.findLastIndex((m) => m.sender !== "CUSTOMER");
  const customerMessages = visibleMessages.filter((m) => m.sender === "CUSTOMER");

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col overflow-hidden bg-ink text-white lg:flex lg:collapsed:w-16">
        <div className="flex h-16 items-center gap-2 pl-5 pr-3 lg:collapsed:justify-center lg:collapsed:px-0">
          <span className="lg:collapsed:hidden">
            <Logo tone="dark" />
          </span>
          <span className="ml-auto lg:collapsed:ml-0">
            <SidebarToggle />
          </span>
        </div>

        <div className="space-y-3 px-3">
          <Link href="/dashboard" title="Kembali ke konsol" className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm lg:collapsed:justify-center lg:collapsed:px-0 text-white/60 transition-colors hover:bg-white/[0.04] hover:text-white">
            <ArrowLeft className="size-4 shrink-0 text-white/45" strokeWidth={1.75} />
            <span className="lg:collapsed:sr-only">Kembali ke konsol</span>
          </Link>
          <Button
            aria-label="Percakapan baru"
            className="h-10 w-full rounded-lg bg-white/[0.92] font-medium text-ink hover:bg-white lg:collapsed:min-w-0 lg:collapsed:px-0"
            onPress={() => void createSession(profile)}
            isDisabled={creatingSession || !partnerId}
          >
            <Plus className="size-4 shrink-0" />
            <span className="lg:collapsed:sr-only">Percakapan baru</span>
          </Button>
        </div>

        <div className="mt-6 px-3 lg:collapsed:hidden">
          <p className="mb-2 px-2.5 text-xs text-white/40">Mitra</p>
          <AppSelect
            ariaLabel="Pilih mitra"
            items={partners.map((p) => ({ id: p.id, label: p.name }))}
            value={partnerId}
            onChange={(id) => id && setPartnerId(id)}
            isDisabled={partnersLoading || partners.length === 0}
            placeholder={partnersLoading ? "Memuat…" : "Pilih mitra"}
            className="w-full"
            triggerClassName="!border-white/12 !bg-white/[0.07] !text-white !shadow-none hover:!bg-white/[0.12] [&_*]:!text-white"
          />
        </div>

        <div className="mt-6 px-3 lg:collapsed:hidden">
          <p className="mb-2 px-2.5 text-xs text-white/40">Simulasikan sebagai</p>
          <div className="space-y-0.5">
            {profiles.map((item) => {
              const active = profile === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void createSession(item.id)}
                  disabled={creatingSession || !partnerId}
                  className="relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.04] disabled:opacity-50"
                >
                  {active && <motion.span layoutId="profile-pill" className="absolute inset-0 rounded-lg bg-white/[0.08] ring-1 ring-inset ring-white/[0.06]" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} />}
                  <span className={`relative size-1.5 shrink-0 rounded-full ${active ? "bg-mint-strong ring-[3px] ring-mint-strong/20" : "bg-white/25"}`} />
                  <span className="relative">
                    <span className={`block text-sm ${active ? "text-white" : "text-white/70"}`}>{item.label}</span>
                    <span className="block text-xs text-white/40">{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {customerNumber && <DemoCustomerId customerNumber={customerNumber} tone="dark" />}
        </div>

        <div className="mt-6 flex min-h-0 flex-1 flex-col px-3 lg:collapsed:invisible">
          <p className="mb-2 px-2.5 text-xs text-white/40">Pesan Anda</p>
          <div className="no-scrollbar space-y-0.5 overflow-y-auto">
            {customerMessages.slice(-8).reverse().map((message) => (
              <button
                key={message.id}
                type="button"
                onClick={() => jumpTo(message.id)}
                title={message.content}
                aria-label={`Lompat ke pesan: ${message.content}`}
                className="block w-full truncate rounded-lg px-2.5 py-2 text-left text-xs text-white/60 transition-colors hover:bg-white/[0.04] hover:text-white"
              >
                {message.content}
              </button>
            ))}
            {customerMessages.length === 0 && <p className="px-2.5 py-2 text-xs leading-5 text-white/40">Belum ada pesan di sesi ini.</p>}
          </div>
        </div>

        <div className="m-3 rounded-xl border border-white/[0.08] p-3 lg:collapsed:hidden">
          <p className="text-xs font-medium text-white/80">Data demo</p>
          <p className="mt-1 text-xs leading-5 text-white/45">Gunakan data fiktif. Foto & suara hanya diproses sementara, tidak disimpan.</p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="z-10 flex h-16 shrink-0 items-center gap-2.5 border-b border-border/80 bg-surface/95 px-3 md:px-8">
          <Link href="/dashboard" aria-label="Kembali ke konsol" className="grid size-9 shrink-0 place-items-center rounded-lg text-text-secondary transition-colors hover:bg-surface-tertiary lg:hidden">
            <ArrowLeft className="size-4" />
          </Link>
          <span className="relative grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-mint-strong">
            <LogoMark />
            <span
              className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white ${
                status === "BOT" ? "bg-success" : status === "NEEDS_HUMAN" ? "bg-warning" : "bg-accent"
              }`}
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-text-primary">{partnerName}</p>
            <p className="truncate text-xs text-text-secondary">{headerSubtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <Pill tone={statusInfo.tone} dot pulse={status === "NEEDS_HUMAN"}>
                {statusInfo.label}
              </Pill>
            </div>
            <span className="hidden text-xs text-text-secondary md:inline">Data demo</span>
            <Button
              isIconOnly
              size="sm"
              variant="secondary"
              aria-label="Percakapan baru"
              onPress={() => void createSession(profile)}
              isDisabled={creatingSession || !partnerId}
              className="lg:hidden"
            >
              <Plus className="size-4" />
            </Button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Pengaturan percakapan"
              aria-expanded={menuOpen}
              aria-controls="chat-settings"
              className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-tertiary hover:text-text-primary lg:hidden lg:collapsed:grid"
            >
              <SlidersHorizontal className="size-4" />
            </button>
          </div>
        </header>

        {partnerError && (
          <div role="alert" className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-fg/15 bg-danger-bg px-4 py-3 text-sm text-danger-fg md:mx-8">
            <span>Daftar mitra gagal dimuat: {partnerError}</span>
            <Button size="sm" variant="secondary" onPress={reloadPartners}>
              <RefreshCw className="size-3.5" /> Coba lagi
            </Button>
          </div>
        )}

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto flex min-h-full max-w-[820px] flex-col">
            {visibleMessages.length === 0 ? (
              <div className="my-auto w-full py-2 sm:py-6">
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="mx-auto max-w-[560px] text-center">
                  <p className="mb-2 text-sm text-text-secondary sm:mb-3">Asisten virtual {partnerName}</p>
                  <h1 className="text-balance font-heading text-[26px] font-medium leading-tight tracking-tight sm:text-[28px] md:text-[40px]">
                    Ada yang bisa kami bantu?
                  </h1>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-text-secondary sm:mt-3 md:text-base">
                    Pilih topik di bawah atau tulis pertanyaan Anda sendiri.
                  </p>
                </motion.div>
                <div className="mx-auto mt-6 grid max-w-[660px] gap-2 sm:mt-8 sm:grid-cols-2 sm:gap-3">
                  {suggestions.map((s, index) => (
                    <motion.button
                      key={s.label}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.08 + index * 0.04 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => pickSuggestion(s)}
                      disabled={!conversationId || sending}
                      className="group flex items-center gap-3 rounded-xl border border-border bg-white p-3 text-left sm:p-4 transition-colors hover:border-text-secondary/30 hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${s.tone}`}>{s.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-text-primary">{s.label}</span>
                        <span className="mt-0.5 block text-xs text-text-secondary">{s.detail}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-text-secondary transition-colors group-hover:text-text-primary" />
                    </motion.button>
                  ))}
                </div>
                {(partnersLoading || creatingSession) && (
                  <p className="mt-6 flex items-center justify-center gap-2 text-xs text-text-secondary">
                    <Spinner size="sm" color="accent" /> Menyiapkan percakapan…
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-auto space-y-5 py-2">
                <div className="text-center">
                  <span className="rounded-full border border-border bg-white/80 px-3 py-1 text-[11px] font-medium text-text-secondary">
                    Hari ini · {profiles.find((p) => p.id === profile)?.label}
                  </span>
                </div>
                <AnimatePresence initial={false}>
                  {visibleMessages.map((message, index) => {
                    const isCustomer = message.sender === "CUSTOMER";
                    if (message.sender === "SYSTEM") {
                      return (
                        <motion.p key={message.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-xs text-text-secondary">
                          {message.content}
                        </motion.p>
                      );
                    }
                    const rich = isRich(message);
                    return (
                      <motion.div
                        key={message.id}
                        layout="position"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        id={`msg-${message.id}`}
                        style={{ originX: isCustomer ? 1 : 0 }}
                        className={`flex items-end gap-2.5 rounded-2xl transition-shadow ${isCustomer ? "justify-end" : "justify-start"} ${
                          highlight === message.id ? "ring-2 ring-accent/50 ring-offset-4" : ""
                        }`}
                      >
                        {!isCustomer && <BotAvatar sender={message.sender} />}
                        <div className={`max-w-[min(85%,600px)] ${isCustomer ? "text-right" : ""}`}>
                          <div
                            className={`inline-block text-left text-sm leading-6 ${
                              isCustomer
                                ? "rounded-bubble rounded-br-md bg-ink px-4 py-2.5 text-white"
                                : message.sender === "AGENT"
                                  ? "rounded-bubble rounded-bl-md border border-ink/10 bg-white px-4 py-2.5 shadow-soft"
                                  : `rounded-bubble rounded-bl-md border border-border bg-white shadow-soft ${rich ? "p-3.5" : "px-4 py-2.5"}`
                            }`}
                          >
                            {rich ? (
                              <RichContent message={message} onAction={!isCustomer ? sendAction : undefined} disabled={sending || status !== "BOT" || (index !== lastBotIndex && !isPromo(message))} />
                            ) : (
                              <p className="whitespace-pre-wrap">{message.content}</p>
                            )}
                          </div>
                          <p className={`mt-1 flex items-center gap-1.5 px-1 text-[11px] text-text-secondary ${isCustomer ? "justify-end" : ""}`}>
                            {!isCustomer && (
                              <span
                                title={SENDER_HINT[message.sender]}
                                className={`inline-flex items-center gap-1 font-medium ${message.sender === "AI" ? "text-accent" : message.sender === "AGENT" ? "text-ink" : ""}`}
                              >
                                {message.sender === "AI" ? <Sparkles className="size-3" /> : message.sender === "AGENT" ? <Headset className="size-3" /> : <Bot className="size-3" />}
                                {senderLabel(message)}
                                <span className="sr-only">: {SENDER_HINT[message.sender]}</span>
                              </span>
                            )}
                            {isCustomer && maskedNote(message.payload) && (
                              <span className="inline-flex items-center gap-1">
                                <LockKeyhole className="size-3" />
                                {maskedNote(message.payload)} ·
                              </span>
                            )}
                            {message.createdAt && <span>{clock(message.createdAt)}</span>}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                <AnimatePresence>
                  {sending && (
                    <motion.div key="typing" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-end gap-2.5">
                      <BotAvatar sender="BOT" />
                      <div className="mb-5 flex items-center gap-2.5 rounded-bubble rounded-bl-md border border-border bg-white px-4 py-3" role="status" aria-live="polite">
                        <TypingDots />
                        <span className="text-xs text-text-secondary">SevaAI sedang {working}…</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {status !== "BOT" && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex justify-center">
                      <span className="inline-flex items-center gap-2 rounded-lg border border-warning-fg/15 bg-warning-bg px-3 py-1.5 text-xs font-medium text-warning-fg">
                        <Headset className="size-3.5" />
                        {status === "NEEDS_HUMAN" ? "Menghubungkan ke tim CS… bot dijeda." : status === "HUMAN" ? "Anda sedang dilayani tim CS." : "Percakapan selesai."}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-6">
          <div className="mx-auto max-w-[820px]">
            <AnimatePresence>
              {error && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger-fg/15 bg-danger-bg px-3 py-2 text-xs text-danger-fg"
                >
                  <span>{error}</span>
                  {partnerError ? (
                    <Button size="sm" variant="secondary" onPress={reloadPartners}>Coba lagi</Button>
                  ) : (
                    sessionFailure?.partnerId === partnerId && (
                      <Button size="sm" variant="secondary" onPress={() => void createSession(profile)}>Buat percakapan lagi</Button>
                    )
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            <form
              onSubmit={submitMessage}
              className="rounded-2xl border border-border bg-white p-2 shadow-soft transition-colors focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/15"
            >
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  isIconOnly
                  variant="ghost"
                  aria-label="Lampirkan foto"
                  isDisabled={!conversationId || sending || recording != null}
                  onPress={() => fileRef.current?.click()}
                  className="shrink-0 rounded-xl text-text-secondary"
                >
                  <Paperclip className="size-4" />
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  suppressHydrationWarning
                  accept="image/*,audio/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void sendMedia(file);
                    event.currentTarget.value = "";
                  }}
                />
                {recording != null ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2 px-2 text-sm text-danger-fg">
                    <span className="size-2 rounded-full bg-danger ring-[3px] ring-danger/20" />
                    Merekam… {String(Math.floor(recording / 60)).padStart(2, "0")}:{String(recording % 60).padStart(2, "0")}
                  </div>
                ) : (
                  <Input
                    ref={inputRef}
                    aria-label="Tulis pesan"
                    // Browser autofill extensions (e.g. Edge) add attributes like fdprocessedid before React hydrates.
                    suppressHydrationWarning
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder={status === "BOT" ? "Tulis pesan" : "Tulis pesan ke CS"}
                    disabled={!conversationId}
                    className="min-w-0 flex-1 border-0 bg-transparent shadow-none focus:ring-0"
                  />
                )}
                <Button
                  type="button"
                  isIconOnly
                  variant={recording != null ? "danger" : "ghost"}
                  aria-label={recording != null ? "Hentikan dan kirim rekaman" : "Rekam voice note"}
                  isDisabled={!conversationId || sending}
                  onPress={recording != null ? stopRecording : startRecording}
                  className={`shrink-0 rounded-xl ${recording != null ? "" : "text-text-secondary"}`}
                >
                  {recording != null ? <Square className="size-4 fill-current" /> : <Mic className="size-4" />}
                </Button>
                <motion.div whileTap={{ scale: 0.92 }}>
                  <Button
                    type="submit"
                    isIconOnly
                    variant="primary"
                    aria-label="Kirim pesan"
                    isDisabled={!conversationId || !text.trim() || sending || recording != null}
                    className="shrink-0 rounded-xl"
                  >
                    {sending ? <Spinner size="sm" color="current" /> : <ArrowUp className="size-5" />}
                  </Button>
                </motion.div>
              </div>
            </form>
            <p className="mt-2 text-center text-[11px] leading-4 text-text-secondary">
              SevaAI dapat keliru. Informasi penting dikonfirmasi oleh tim layanan pelanggan.
            </p>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden lg:collapsed:block"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-ink/50" onClick={() => setMenuOpen(false)} aria-hidden="true" />
            <motion.div
              id="chat-settings"
              role="dialog"
              aria-modal="true"
              aria-label="Pengaturan percakapan"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 36 }}
              className="absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl md:max-w-xl md:border-x"
            >
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-text-secondary">Pengaturan</p>
                  <h2 className="mt-1 font-heading text-lg font-semibold text-text-primary">Percakapan</h2>
                  <p className="mt-0.5 text-xs text-text-secondary">Pilih mitra dan profil pelanggan untuk simulasi.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Tutup pengaturan"
                  autoFocus
                  className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-text-secondary transition-colors hover:bg-surface-tertiary hover:text-text-primary"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-5 space-y-2">
                <p className="text-xs font-medium text-text-primary">Mitra</p>
                <AppSelect
                  ariaLabel="Pilih mitra"
                  items={partners.map((partner) => ({ id: partner.id, label: partner.name }))}
                  value={partnerId}
                  onChange={(id) => {
                    if (!id) return;
                    setPartnerId(id);
                    setMenuOpen(false);
                  }}
                  isDisabled={partnersLoading || partners.length === 0}
                  placeholder={partnersLoading ? "Memuat mitra…" : "Pilih mitra"}
                  className="w-full"
                />
              </div>

              <div className="mt-5">
                <p className="text-xs font-medium text-text-primary">Simulasikan sebagai</p>
                <div className="mt-2 space-y-2">
                  {profiles.map((item) => {
                    const active = profile === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        disabled={creatingSession || !partnerId}
                        onClick={() => {
                          setMenuOpen(false);
                          void createSession(item.id);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors disabled:opacity-50 ${
                          active ? "border-accent/30 bg-accent-soft/60" : "border-border bg-surface hover:bg-surface-secondary"
                        }`}
                      >
                        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${active ? "bg-accent text-white" : "bg-surface-tertiary text-text-secondary"}`}>
                          {active ? <Check className="size-4" /> : <UserRound className="size-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-text-primary">{item.label}</span>
                          <span className="block text-xs text-text-secondary">{item.hint}</span>
                        </span>
                        {active && <Pill tone="accent" size="xs">Aktif</Pill>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {customerNumber && <DemoCustomerId customerNumber={customerNumber} tone="light" />}

              <Button
                className="mt-5 h-11 w-full rounded-xl"
                variant="primary"
                onPress={() => {
                  setMenuOpen(false);
                  void createSession(profile);
                }}
                isDisabled={creatingSession || !partnerId}
              >
                <Plus className="size-4" />
                Percakapan baru
              </Button>
              <p className="mt-3 text-center text-[11px] leading-4 text-text-secondary">
                Data demo · percakapan ini tidak memengaruhi pelanggan sungguhan.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
