"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, AvatarFallback, Button, Input, Spinner } from "@heroui/react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Check,
  CircleHelp,
  Copy,
  Headset,
  LockKeyhole,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  ReceiptText,
  RefreshCw,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Square,
  UserRound,
  Wifi,
  X,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useSidebar } from "@/hooks/useSidebar";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage, isAbort } from "@/lib/api";
import { clock, CONVERSATION_STATUS, maskedNote, partnerLabel, partnerNote, SENDER_HINT, senderLabel } from "@/lib/format";
import { useChannelEvents } from "@/lib/realtime";
import { Logo } from "@/components/layout/Logo";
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
  { label: "Pasang internet baru", detail: "Cek cakupan & pilih paket", icon: <Rocket className="size-4" />, tone: "", action: { button: "menu", label: "Saya mau pasang internet baru" } },
  { label: "Cek tagihan", detail: "Lihat tagihan terbaru", icon: <ReceiptText className="size-4" />, tone: "", send: "Cek tagihan saya" },
  { label: "Lapor gangguan", detail: "Internet lambat atau mati", icon: <Wifi className="size-4" />, tone: "", send: "Internet saya gangguan, tidak bisa connect" },
  { label: "Tanya lainnya", detail: "Tulis pertanyaan sendiri", icon: <CircleHelp className="size-4" />, tone: "" },
];

const quickChips: Array<{ label: string; send?: string; action?: ChatAction }> = [
  { label: "Cek tagihan", send: "Cek tagihan saya" },
  { label: "Lapor gangguan", send: "Internet saya gangguan, lampu LOS merah" },
  { label: "Lihat paket", action: { button: "lihat_paket", label: "Lihat paket" } },
  { label: "Hubungi CS", action: { button: "talk_cs", label: "Saya ingin bicara dengan CS" } },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <button
      type="button"
      onClick={() => void onCopy()}
      aria-label={copied ? "Tersalin" : "Salin pesan"}
      title={copied ? "Tersalin" : "Salin pesan"}
      className="inline-flex size-5 items-center justify-center rounded-md text-text-secondary opacity-0 transition hover:bg-surface-secondary hover:text-text-primary focus-visible:opacity-100 group-hover/msg:opacity-100"
    >
      {copied ? <Check className="size-3 text-success-fg" /> : <Copy className="size-3" />}
    </button>
  );
}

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
    <div className={dark ? "mt-3 rounded-lg border border-white/[0.08] px-2.5 py-2" : "mt-4 rounded-xl border border-border bg-surface-secondary p-3"}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs ${dark ? "text-white/62" : "font-medium text-text-primary"}`}>ID pelanggan</span>
        <span className={`text-xs ${dark ? "text-white/45" : "text-text-secondary"}`}>Data demo</span>
      </div>
      <p className={`mt-1 font-mono text-sm tabular-nums ${dark ? "text-white/62" : "text-text-secondary"}`}>
        {head}
        <span className={dark ? "font-medium text-white" : "font-medium text-text-primary"}>{tail}</span>
      </p>
      <p className={`mt-1 text-xs leading-5 ${dark ? "text-white/45" : "text-text-secondary"}`}>Ketik {tail} saat SevaAI meminta 4 digit terakhir</p>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="flex items-center gap-1" aria-label="SevaAI sedang mengetik">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-accent"
          animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

function BotAvatar({ sender }: { sender: string }) {
  if (sender === "AGENT") {
    return (
      <Avatar size="sm" className="mt-0.5 shrink-0 bg-accent text-white">
        <AvatarFallback><Headset className="size-4" /></AvatarFallback>
      </Avatar>
    );
  }
  return (
    <Avatar size="sm" className="mt-0.5 shrink-0 bg-accent-soft text-accent-strong ring-1 ring-accent/20">
      <AvatarFallback>{sender === "AI" ? <Sparkles className="size-4" /> : <Bot className="size-4" />}</AvatarFallback>
    </Avatar>
  );
}

export default function ChatPage() {
  const { partnerId } = usePartner();
  return <Chat key={partnerId} />;
}

const nowIso = () => new Date().toISOString();

function Chat() {
  const { partnerId, setPartnerId, partners, loading: partnersLoading, error: partnerError, reload: reloadPartners } = usePartner();
  const { open: sidebarOpen, toggle: toggleSidebar } = useSidebar();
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
  const [showScrollBottom, setShowScrollBottom] = useState(false);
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
      return next.length === current.length && next.at(-1)?.id === current.at(-1)?.id ? current : next;
    });
    setStatus(response.status);
  }, []);

  useInterval(() => {
    if (conversationId && !sending) void refresh(conversationId).catch(() => {});
  }, conversationId ? 3500 : null);

  useChannelEvents(conversationId ? `conversation-${conversationId}` : null, ["message:new", "conversation:status"], () => {
    if (conversationId && !sending) void refresh(conversationId).catch(() => {});
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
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

  const partnerName = partnerLabel(partners.find((partner) => partner.id === partnerId)?.name) || "Pilih mitra";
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
    <div className="flex h-dvh overflow-hidden bg-canvas">
      {/* Desktop Sidebar aligned with Console AppSidebar — smoothly collapsible */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarOpen ? 264 : 0, opacity: sidebarOpen ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 38 }}
        aria-hidden={!sidebarOpen}
        className={`hidden shrink-0 overflow-hidden bg-ink text-white lg:block ${
          sidebarOpen ? "border-r border-white/10" : "pointer-events-none border-r-0"
        }`}
      >
        <div className="flex h-full w-[264px] flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-4">
          <Link href="/" aria-label="Kembali ke halaman pembuka">
            <Logo tone="dark" />
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Tutup sidebar"
            title="Tutup sidebar"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-white/75 transition-colors hover:border-white/20 hover:bg-white/[0.12] hover:text-white"
          >
            <PanelLeftClose className="size-4" />
          </button>
        </div>

        <div className="space-y-2.5 p-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-[9px] px-2.5 py-2 text-[13px] font-medium text-white/75 transition hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft className="size-4 text-white/65" />
            Kembali ke konsol
          </Link>
          <Button
            size="sm"
            className="h-9 w-full rounded-[9px] bg-mint font-semibold text-ink hover:bg-white"
            onPress={() => void createSession(profile)}
            isDisabled={creatingSession || !partnerId}
          >
            <Plus className="size-4" />
            Percakapan baru
          </Button>
        </div>

        <div className="mt-2 px-3">
          <p className="mb-1.5 px-1 text-xs text-white/62">Mitra</p>
          <AppSelect
            ariaLabel="Pilih mitra"
            items={partners.map((p) => ({ id: p.id, label: partnerLabel(p.name), description: partnerNote(p.name) }))}
            tone="dark"
            value={partnerId}
            onChange={(id) => id && setPartnerId(id)}
            isDisabled={partnersLoading || partners.length === 0}
            placeholder={partnersLoading ? "Memuat…" : "Pilih mitra"}
            className="w-full"
            triggerClassName="!h-9 !rounded-[9px] !border-white/15 !bg-white/[0.07] !text-[13px] !font-medium !text-white !shadow-none hover:!bg-white/[0.12] [&_*]:!text-white"
          />
        </div>

        <div className="mt-5 px-3">
          <p className="mb-1.5 px-1 text-xs text-white/62">Simulasikan sebagai</p>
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
                  className="relative flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left transition hover:bg-white/[0.06] disabled:opacity-50"
                >
                  {active && <motion.span layoutId="profile-pill" className="absolute inset-0 rounded-[9px] bg-white/[0.11] ring-1 ring-inset ring-white/10" />}
                  <span className={`relative size-2 shrink-0 rounded-full ${active ? "bg-mint-strong" : "bg-white/35"}`} />
                  <span className="relative min-w-0">
                    <span className={`block text-[13px] ${active ? "font-semibold text-white" : "text-white/80"}`}>{item.label}</span>
                    <span className="block text-[11px] text-white/62">{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {customerNumber && <DemoCustomerId customerNumber={customerNumber} tone="dark" />}
        </div>

        <div className="mt-5 flex min-h-0 flex-1 flex-col border-t border-white/[0.08] px-3 pt-4">
          <p className="mb-1.5 px-1 text-xs text-white/62">Pesan Anda</p>
          <div className="no-scrollbar space-y-0.5 overflow-y-auto pb-3">
            {customerMessages.slice(-8).reverse().map((message) => (
              <button
                key={message.id}
                type="button"
                onClick={() => jumpTo(message.id)}
                title={message.content}
                aria-label={`Lompat ke pesan: ${message.content}`}
                className="block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs text-white/75 transition hover:bg-white/[0.07] hover:text-white"
              >
                {message.content}
              </button>
            ))}
            {customerMessages.length === 0 && (
              <p className="px-2.5 py-1.5 text-xs leading-5 text-white/62">Belum ada pesan di sesi ini.</p>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-white/[0.08] p-3">
          <p className="px-1 text-[11px] leading-4 text-white/62">
            Data demo · gunakan data fiktif. Foto & suara hanya diproses sementara.
          </p>
        </div>
        </div>
      </motion.aside>

      {/* Main chat pane */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="z-10 flex h-14 shrink-0 items-center gap-2.5 border-b border-border bg-surface px-3 sm:h-16 md:px-6">
          <Link
            href="/dashboard"
            aria-label="Kembali ke konsol"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-text-secondary transition hover:bg-surface-secondary hover:text-text-primary lg:hidden"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <AnimatePresence initial={false}>
            {!sidebarOpen && (
              <motion.button
                key="open-chat-sidebar"
                type="button"
                onClick={toggleSidebar}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 440, damping: 34 }}
                aria-label="Buka sidebar"
                title="Buka sidebar"
                className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition-colors hover:border-accent/40 hover:text-accent lg:inline-flex"
              >
                <PanelLeftOpen className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>
          <span className="relative grid size-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent ring-1 ring-accent/20">
            <Sparkles className="size-4" />
            <span
              className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white ${
                status === "BOT" ? "bg-success" : status === "NEEDS_HUMAN" ? "bg-warning" : "bg-accent"
              }`}
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text-primary">{partnerName}</p>
            <p className="truncate text-[11px] text-text-secondary sm:text-xs">{headerSubtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Pill tone={statusInfo.tone} size="xs" dot pulse={status === "NEEDS_HUMAN"}>
              <span className="sm:hidden">
                {status === "NEEDS_HUMAN" ? "Ke CS" : status === "HUMAN" ? "CS" : status === "CLOSED" ? "Selesai" : "Bot"}
              </span>
              <span className="hidden sm:inline">{statusInfo.label}</span>
            </Pill>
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
              className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-surface text-text-secondary transition hover:bg-surface-secondary hover:text-text-primary lg:hidden"
            >
              <SlidersHorizontal className="size-4" />
            </button>
          </div>
        </header>

        {partnerError && (
          <div role="alert" className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-fg/20 bg-danger-bg px-4 py-3 text-xs text-danger-fg md:mx-6">
            <span>Daftar mitra gagal dimuat: {partnerError}</span>
            <Button size="sm" variant="secondary" onPress={reloadPartners}>
              <RefreshCw className="size-3.5" /> Coba lagi
            </Button>
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={(event) => {
            const el = event.currentTarget;
            setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 180);
          }}
          className="relative min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8 md:py-7"
        >
          <div className="mx-auto flex min-h-full max-w-[780px] flex-col">
            {visibleMessages.length === 0 ? (
              <div className="my-auto w-full py-6">
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-[520px] text-center">
                  <p className="mb-2 text-xs text-text-secondary">Asisten virtual {partnerName}</p>
                  <h1 className="text-balance font-heading text-[26px] font-medium leading-tight tracking-tight text-text-primary sm:text-3xl md:text-[34px]">
                    Ada yang bisa kami bantu?
                  </h1>
                  <p className="mx-auto mt-2.5 max-w-md text-sm leading-5 text-text-secondary">
                    Pilih topik di bawah atau tulis pertanyaan Anda sendiri.
                  </p>
                </motion.div>
                <div className="mx-auto mt-7 grid max-w-[620px] gap-2.5 sm:grid-cols-2 sm:gap-3">
                  {suggestions.map((s, index) => (
                    <motion.button
                      key={s.label}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.06 + index * 0.04 }}
                      onClick={() => pickSuggestion(s)}
                      disabled={!conversationId || sending}
                      className="group flex items-center gap-3.5 rounded-[14px] border border-border bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-accent/40 hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-border bg-canvas text-text-secondary transition-colors group-hover:text-accent">{s.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-text-primary">{s.label}</span>
                        <span className="mt-0.5 block text-xs text-text-secondary">{s.detail}</span>
                      </span>
                      <span className="text-text-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-accent">→</span>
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
              <div className="mt-auto space-y-4 py-1">
                <div className="text-center">
                  <span className="rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-medium text-text-secondary">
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
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2 }}
                        id={`msg-${message.id}`}
                        className={`group/msg flex items-start gap-2.5 rounded-2xl transition-shadow ${isCustomer ? "justify-end" : "justify-start"} ${
                          highlight === message.id ? "ring-2 ring-accent/50 ring-offset-4" : ""
                        }`}
                      >
                        {!isCustomer && <BotAvatar sender={message.sender} />}
                        <div className={`max-w-[min(86%,620px)] ${isCustomer ? "text-right" : ""}`}>
                          <div
                            className={`inline-block text-left text-sm leading-6 ${
                              isCustomer
                                ? "rounded-bubble rounded-tr-md bg-ink px-4 py-2.5 text-white shadow-soft"
                                : message.sender === "AGENT"
                                  ? "rounded-bubble rounded-tl-md bg-accent px-4 py-2.5 text-white shadow-soft"
                                  : `rounded-bubble rounded-tl-md border border-border bg-surface shadow-soft ${rich ? "p-3.5" : "px-4 py-2.5"}`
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
                                className={`inline-flex items-center gap-1 font-medium ${message.sender === "AI" ? "text-accent" : message.sender === "AGENT" ? "text-text-primary" : ""}`}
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
                            {message.createdAt && <span className="tabular-nums">{clock(message.createdAt)}</span>}
                            {message.type === "TEXT" && message.content && !maskedNote(message.payload) && <CopyButton text={message.content} />}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                <AnimatePresence>
                  {sending && (
                    <motion.div key="typing" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-start gap-2.5">
                      <BotAvatar sender="BOT" />
                      <div className="flex items-center gap-2.5 rounded-bubble rounded-tl-md border border-border bg-surface px-4 py-2.5 shadow-soft" role="status" aria-live="polite">
                        <TypingDots />
                        <span className="text-xs text-text-secondary">SevaAI sedang {working}…</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {status !== "BOT" && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex justify-center pt-1">
                      <span className="inline-flex items-center gap-2 rounded-full border border-warning-fg/20 bg-warning-bg px-3 py-1.5 text-xs font-medium text-warning-fg">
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

        {/* Floating studio composer + quick prompt chips */}
        <div className="relative shrink-0 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-5">
          <AnimatePresence>
            {showScrollBottom && visibleMessages.length > 0 && (
              <motion.button
                key="scroll-bottom"
                type="button"
                onClick={() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })}
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                aria-label="Gulir ke pesan terbaru"
                title="Gulir ke pesan terbaru"
                className="absolute -top-9 left-1/2 z-20 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-border bg-surface text-text-primary shadow-lift transition-colors hover:border-accent/40 hover:text-accent"
              >
                <ArrowDown className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>
          <div className="mx-auto max-w-[780px]">
            {visibleMessages.length > 0 && status === "BOT" && (
              <div className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {quickChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={!conversationId || sending}
                    onClick={() => {
                      if (chip.action) sendAction(chip.action);
                      else if (chip.send) void sendText(chip.send);
                    }}
                    className="shrink-0 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-text-secondary shadow-[0_1px_2px_rgba(11,34,40,0.03)] transition-colors hover:border-accent/40 hover:bg-accent-soft/60 hover:text-accent disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
            <AnimatePresence>
              {error && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger-fg/20 bg-danger-bg px-3 py-2 text-xs text-danger-fg"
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
              className="rounded-2xl border border-border bg-surface p-1.5 shadow-soft transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15"
            >
              <div className="flex items-center gap-1">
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
                  <div className="flex min-w-0 flex-1 items-center gap-2 px-2 text-sm tabular-nums text-danger-fg">
                    <span className="size-2 rounded-full bg-danger" />

                    Merekam… {String(Math.floor(recording / 60)).padStart(2, "0")}:{String(recording % 60).padStart(2, "0")}
                  </div>
                ) : (
                  <Input
                    ref={inputRef}
                    aria-label="Tulis pesan"
                    suppressHydrationWarning
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder={status === "BOT" ? "Tulis pesan untuk SevaAI…" : "Tulis pesan untuk tim CS…"}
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
                  {recording != null ? <Square className="size-3.5 fill-current" /> : <Mic className="size-4" />}
                </Button>
                <Button
                  type="submit"
                  isIconOnly
                  variant="primary"
                  aria-label="Kirim pesan"
                  isDisabled={!conversationId || !text.trim() || sending || recording != null}
                  className="shrink-0 rounded-xl"
                >
                  {sending ? <Spinner size="sm" color="current" /> : <ArrowUp className="size-4" />}
                </Button>
              </div>
            </form>
            <p className="mt-2 flex items-center justify-center gap-2 text-center text-[11px] leading-4 text-text-secondary">
              <span>SevaAI dapat keliru. Informasi penting dikonfirmasi oleh tim CS.</span>
              <span className="hidden items-center gap-1 md:inline-flex">
                <span className="kbd-chip">Enter</span> kirim
              </span>
            </p>
          </div>
        </div>
      </main>

      {/* Mobile settings bottom sheet */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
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
              transition={{ type: "spring", stiffness: 400, damping: 38 }}
              className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[var(--overlay-shadow)]"
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-base font-semibold text-text-primary">Pengaturan percakapan</h2>
                  <p className="mt-0.5 text-xs text-text-secondary">Pilih mitra dan profil pelanggan untuk simulasi.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Tutup pengaturan"
                  autoFocus
                  className="grid size-8 shrink-0 place-items-center rounded-lg border border-border text-text-secondary transition hover:bg-surface-secondary hover:text-text-primary"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 space-y-1.5">
                <p className="text-xs font-medium text-text-primary">Mitra</p>
                <AppSelect
                  ariaLabel="Pilih mitra"
                  items={partners.map((partner) => ({ id: partner.id, label: partnerLabel(partner.name), description: partnerNote(partner.name) }))}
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

              <div className="mt-4">
                <p className="text-xs font-medium text-text-primary">Simulasikan sebagai</p>
                <div className="mt-2 space-y-1.5">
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
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition disabled:opacity-50 ${
                          active ? "border-accent/40 bg-accent-soft/70" : "border-border bg-surface hover:bg-surface-secondary"
                        }`}
                      >
                        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${active ? "bg-accent text-white" : "bg-surface-secondary text-text-secondary"}`}>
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
                className="mt-5 h-10 w-full rounded-xl"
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
