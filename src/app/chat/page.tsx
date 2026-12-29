"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, AvatarFallback, Button, Spinner } from "@heroui/react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Check,
  CircleHelp,
  Copy,
  Headset,
  Inbox,
  LayoutDashboard,
  LockKeyhole,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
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
import { clock, CONVERSATION_STATUS, maskedNote, partnerLabel, partnerNote, QUEUED_NEXT_SHIFT, SENDER_HINT, senderLabel } from "@/lib/format";
import { useChannelEvents } from "@/lib/realtime";
import { Logo, LogoMark, LogoTile } from "@/components/layout/Logo";
import AppSelect from "@/components/ui/AppSelect";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Pill from "@/components/ui/Pill";
import RichContent, { isRich, type ChatAction, type ChatMessage } from "@/components/chat/RichContent";
import { ENTRY_OPTIONS, entryBySlug } from "@/lib/entryPoints";

const profiles = [
  { id: "baru", label: "Pelanggan baru", hint: "Belum berlangganan" },
  { id: "aktif", label: "Pelanggan aktif", hint: "Punya paket & tagihan" },
  { id: "pasif", label: "Pelanggan pasif", hint: "Lama tidak aktif" },
  // Progress 3 Fase 6: a subscriber's first chat, which runs the two-consent activation.
  { id: "aktivasi", label: "Pertama kali chat", hint: "Sudah berlangganan, belum aktivasi" },
];

const entryItems = ENTRY_OPTIONS.map((e) => ({ id: e.slug, label: e.label }));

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
/** "Sudah normal / Belum" after a technician visit: answerable later and even while CS owns the chat (Fase 4.4). */
const isVisitDone = (message: ChatMessage) => (message.payload as { template?: string } | undefined)?.template === "visit_done";

type SessionResponse = { conversation: { id: string }; customer?: { customerNumber?: string }; demoMode?: boolean };

/**
 * Fase 3 demo: 22.00 WIB today, outside every partner's CS shift. Sent as x-demo-now, which the backend
 * honours only with DEMO_MODE=true. Read at request time, never during render.
 */
const afterHoursNow = () => `${new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)}T22:00:00+07:00`;

/** "Simulasikan di luar jam kerja" switch, in the dark sidebar and in the light settings sheet. */
function AfterHoursSwitch({ on, onChange, tone }: { on: boolean; onChange: (on: boolean) => void; tone: "dark" | "light" }) {
  const dark = tone === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`mt-3 flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors ${dark ? "hover:bg-white/[0.06]" : "border border-border bg-surface p-3 hover:bg-surface-secondary"}`}
    >
      <span className="min-w-0 flex-1">
        <span className={`block text-[13px] ${dark ? "text-white/85" : "text-sm font-medium text-text-primary"}`}>Simulasikan di luar jam kerja</span>
        <span className={`block text-[11px] ${dark ? "text-white/55" : "text-xs text-text-secondary"}`}>{on ? "Waktu demo 22.00 WIB" : "Pakai jam sekarang"} · data demo</span>
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? (dark ? "bg-mint-strong" : "bg-accent") : dark ? "bg-white/20" : "bg-border"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${on ? "translate-x-[18px]" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}

/** "Reset demo": opens the confirmation; the result line stays until the next reset. */
function DemoResetButton({ onPress, note, tone }: { onPress: () => void; note: string | null; tone: "dark" | "light" }) {
  const dark = tone === "dark";
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={onPress}
        className={`flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors ${dark ? "hover:bg-white/[0.06]" : "border border-border bg-surface p-3 hover:bg-surface-secondary"}`}
      >
        <RotateCcw className={`size-4 shrink-0 ${dark ? "text-white/60" : "text-text-secondary"}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={`block text-[13px] ${dark ? "text-white/85" : "text-sm font-medium text-text-primary"}`}>Reset demo</span>
          <span className={`block text-[11px] ${dark ? "text-white/55" : "text-xs text-text-secondary"}`}>Tutup tiket dan kunjungan sisa latihan</span>
        </span>
      </button>
      {note && (
        <p role="status" className={`mt-1 px-2.5 text-[11px] ${dark ? "text-white/55" : "text-xs text-text-secondary"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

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
  // Bot and AI replies both come from SevaAI, so they share the brand avatar (as on WhatsApp).
  return <LogoTile className="mt-0.5 size-8" />;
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
  // Fase 3: after-hours demo switch and, while queued, when CS will reply.
  const [demoMode, setDemoMode] = useState(false);
  const [afterHours, setAfterHours] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetNote, setResetNote] = useState<string | null>(null);
  const [csOpensLabel, setCsOpensLabel] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [profile, setProfile] = useState("baru");
  // Progress 3 Fase 6: entry point the session starts from (?src=..., or "Masuk dari").
  const [entry, setEntry] = useState("direct");
  const [recording, setRecording] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [working, setWorking] = useState("membaca pesan Kakak");
  // Fase 7: quick replies show only the typing dots; the "SevaAI sedang ..." line appears after 2.5 s
  // (from the backend's message:processing event, or this local guess when realtime is off).
  const [showWorking, setShowWorking] = useState(false);
  const workingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startWorking = (label: string) => {
    setWorking(label);
    setShowWorking(false);
    if (workingTimer.current) clearTimeout(workingTimer.current);
    workingTimer.current = setTimeout(() => setShowWorking(true), 2500);
  };
  const stopWorking = () => {
    if (workingTimer.current) clearTimeout(workingTimer.current);
    workingTimer.current = null;
    setShowWorking(false);
  };
  const [highlight, setHighlight] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingSeq = useRef(0);
  /*
   * The message being sent, shown at once. A poll or realtime refresh that started before the send can
   * land while the POST is still running; without this it would replace the list with the server copy
   * (no message yet) and the chat would jump back to the welcome screen.
   */
  const pendingRef = useRef<ChatMessage | null>(null);
  /** Message ids on screen when a voice note was sent: its saved copy (the transcript) is the first new one. */
  const knownIdsRef = useRef<Set<string>>(new Set());
  const sendingRef = useRef(false);
  const conversationId = session?.partnerId === partnerId ? session.id : null;
  const customerNumber = conversationId ? session?.customerNumber ?? null : null;
  const visibleMessages = useMemo(() => (conversationId ? messages : []), [conversationId, messages]);
  const creatingSession = Boolean(partnerId && !conversationId && sessionFailure?.partnerId !== partnerId);

  const createSession = useCallback(
    async (nextProfile: string, nextEntry?: string) => {
      if (!partnerId) return;
      const source = nextEntry ?? entry;
      setProfile(nextProfile);
      setEntry(source);
      setSession(null);
      setSessionFailure(null);
      setError(null);
      setStatus("BOT");
      setCsOpensLabel(null);
      try {
        const response = await api<SessionResponse>("/api/chat/sessions", {
          method: "POST",
          body: JSON.stringify({ partnerId, profile: nextProfile, source }),
        });
        setMessages([]);
        setDemoMode(!!response.demoMode);
        setSession({ partnerId, id: response.conversation.id, customerNumber: response.customer?.customerNumber });
        // The entry point's prefilled text waits in the composer, like a wa.me link.
        const prefill = entryBySlug(source)?.prefill;
        if (prefill) setText(prefill);
      } catch (cause) {
        const message = errorMessage(cause, "Percakapan baru gagal dibuat.");
        setSessionFailure({ partnerId, message });
        setError(message);
      }
    },
    [partnerId, entry],
  );

  const resetDemo = useCallback(async () => {
    if (!partnerId) return;
    setResetBusy(true);
    try {
      const r = await api<{ tickets: number; visits: number; conversations: number }>("/api/chat/demo-reset", {
        method: "POST",
        body: JSON.stringify({ partnerId }),
      });
      setResetNote(`Ditutup: ${r.tickets} tiket, ${r.visits} kunjungan, ${r.conversations} percakapan`);
      setResetOpen(false);
      await createSession(profile);
    } catch (cause) {
      setResetNote(errorMessage(cause, "Reset demo gagal."));
      setResetOpen(false);
    } finally {
      setResetBusy(false);
    }
  }, [partnerId, profile, createSession]);

  useEffect(() => {
    if (!partnerId) return;
    const controller = new AbortController();
    // /chat?src=qr-router: start from that entry point as a subscriber's first chat.
    const start = entryBySlug(new URLSearchParams(window.location.search).get("src"));
    const startProfile = start?.prefill ? "aktivasi" : "baru";
    api<SessionResponse>("/api/chat/sessions", {
      method: "POST",
      body: JSON.stringify({ partnerId, profile: startProfile, source: start?.slug ?? "direct" }),
      signal: controller.signal,
    }).then(
      (response) => {
        setDemoMode(!!response.demoMode);
        setSession({ partnerId, id: response.conversation.id, customerNumber: response.customer?.customerNumber });
        if (start) {
          setProfile(startProfile);
          setEntry(start.slug);
          if (start.prefill) setText(start.prefill);
        }
      },
      (cause: unknown) => {
        if (isAbort(cause)) return;
        const message = errorMessage(cause, "Percakapan baru gagal dibuat.");
        setSessionFailure({ partnerId, message });
        setError(message);
      },
    );
    return () => controller.abort();
  }, [partnerId]);

  const demoHeaders = useCallback((): Record<string, string> => (demoMode && afterHours ? { "x-demo-now": afterHoursNow() } : {}), [demoMode, afterHours]);

  const refresh = useCallback(async (id: string) => {
    const response = await api<{ status: string; csOpensLabel?: string | null; messages?: ChatMessage[] }>(`/api/conversations/${id}`, { headers: demoHeaders() });
    setMessages((current) => {
      const server = response.messages || [];
      const pending = pendingRef.current;
      // Keep the optimistic message until the server list contains it.
      const caughtUp =
        !pending ||
        server.some(
          (m) =>
            m.sender === "CUSTOMER" &&
            // A voice note comes back as its transcript, so it is matched as the first new audio message.
            (pending.type === "AUDIO"
              ? m.type === "AUDIO" && !knownIdsRef.current.has(m.id)
              : m.content === pending.content && Date.parse(m.createdAt ?? "") >= Date.parse(pending.createdAt ?? "") - 60_000),
        );
      const next = caughtUp ? server : [...server, pending];
      return next.length === current.length && next.at(-1)?.id === current.at(-1)?.id ? current : next;
    });
    // The voice note is now words; the bot is reading them, no longer listening.
    if (sendingRef.current && pendingRef.current?.type === "AUDIO" && (response.messages || []).some((m) => m.sender === "CUSTOMER" && m.type === "AUDIO" && !knownIdsRef.current.has(m.id))) setWorking("membaca pesan Kakak");
    setStatus(response.status);
    setCsOpensLabel(response.csOpensLabel ?? null);
  }, [demoHeaders]);

  useInterval(() => {
    if (conversationId && !sendingRef.current) void refresh(conversationId).catch(() => {});
  }, conversationId ? 3500 : null);

  useChannelEvents(conversationId ? `conversation-${conversationId}` : null, ["message:new", "conversation:status"], () => {
    // While a voice note is processing, still refresh: the transcript is saved before the reply is ready,
    // so the customer sees their words replace "Voice note terkirim" as soon as they exist.
    if (conversationId && (!sendingRef.current || pendingRef.current?.type === "AUDIO")) void refresh(conversationId).catch(() => {});
  });
  useChannelEvents(conversationId ? `conversation-${conversationId}` : null, ["message:processing"], (_event, data) => {
    const label = (data as { label?: string } | null)?.label;
    if (!sendingRef.current || !label) return;
    setWorking(label);
    setShowWorking(true);
  });
  // Fase 4: technician status changes made in /tickets show up here right away.
  useChannelEvents(partnerId ? `partner-${partnerId}-visits` : null, ["visit:updated"], (_event, data) => {
    const target = (data as { conversationId?: string | null } | null)?.conversationId;
    if (conversationId && !sendingRef.current && (!target || target === conversationId)) void refresh(conversationId).catch(() => {});
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Empty chat: keep the welcome title in view (short phones would otherwise scroll past it).
    if (visibleMessages.length === 0 && !sending) el.scrollTo({ top: 0 });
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
    sendingRef.current = true;
    startWorking(describeWork(body));
    setError(null);
    const pendingId = `pending-${++pendingSeq.current}`;
    const shown = body.text ?? body.label;
    if (shown) {
      const pending: ChatMessage = { id: pendingId, sender: "CUSTOMER", type: "TEXT", content: shown, createdAt: nowIso() };
      pendingRef.current = pending;
      setMessages((current) => [...current, pending]);
    }
    try {
      await api(`/api/chat/${conversationId}/messages`, { method: "POST", body: JSON.stringify(body), headers: demoHeaders() });
      pendingRef.current = null;
      await refresh(conversationId);
      return true;
    } catch (cause) {
      pendingRef.current = null;
      setMessages((current) => current.filter((m) => m.id !== pendingId));
      setError(errorMessage(cause, "Pesan gagal dikirim."));
      return false;
    } finally {
      sendingRef.current = false;
      setSending(false);
      stopWorking();
    }
  };

  const sendText = async (value?: string) => {
    const message = (value ?? text).trim();
    if (!message) return;
    if (value === undefined) {
      setText("");
      if (inputRef.current) inputRef.current.style.height = "auto";
    }
    const ok = await post({ text: message });
    if (!ok && value === undefined) setText(message);
  };

  const sendAction = (action: ChatAction) => void post({ button: action.button, label: action.label });

  const sendMedia = async (file: File) => {
    if (!conversationId || sending) return;
    const isImage = file.type.startsWith("image");
    setSending(true);
    sendingRef.current = true;
    startWorking(describeWork({ media: isImage ? "image" : "audio" }));
    setError(null);
    // Same as text: the attachment bubble shows at once while the upload and reply run.
    const pending: ChatMessage = { id: `pending-${++pendingSeq.current}`, sender: "CUSTOMER", type: isImage ? "IMAGE" : "AUDIO", content: isImage ? "[foto]" : "[voice note]", createdAt: nowIso() };
    knownIdsRef.current = new Set(messages.map((m) => m.id));
    pendingRef.current = pending;
    setMessages((current) => [...current, pending]);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await api(`/api/chat/${conversationId}/media`, { method: "POST", body: formData, headers: demoHeaders() });
      pendingRef.current = null;
      await refresh(conversationId);
    } catch (cause) {
      pendingRef.current = null;
      setMessages((current) => current.filter((m) => m.id !== pending.id));
      setError(errorMessage(cause, "Lampiran gagal dikirim."));
    } finally {
      sendingRef.current = false;
      setSending(false);
      stopWorking();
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
      : status === "NEEDS_HUMAN" && csOpensLabel
        ? `CS akan membalas ${csOpensLabel}`
        : status === "NEEDS_HUMAN"
          ? "Menghubungkan ke tim CS…"
        : status === "HUMAN"
          ? "Dilayani tim CS"
          : status === "CLOSED"
            ? "Percakapan selesai"
            : "Asisten virtual · online";
  const lastBotIndex = visibleMessages.findLastIndex((m) => m.sender !== "CUSTOMER");
  const customerMessages = visibleMessages.filter((m) => m.sender === "CUSTOMER");
  const empty = visibleMessages.length === 0;

  const errorAlert = (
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
  );

  // One composer, centred on the welcome screen and docked at the bottom once the chat starts.
  const composer = (
    <form
      onSubmit={submitMessage}
      className="rounded-[20px] border border-border bg-surface shadow-soft transition-[border-color,box-shadow] focus-within:border-accent/50 focus-within:shadow-lift"
    >
      {recording != null ? (
        <div className={`flex items-center gap-2 px-4 text-sm tabular-nums text-danger-fg ${empty ? "min-h-[72px]" : "min-h-[52px]"}`}>
          <span className="size-2 rounded-full bg-danger" />
          Merekam voice note… {String(Math.floor(recording / 60)).padStart(2, "0")}:{String(recording % 60).padStart(2, "0")}
        </div>
      ) : (
        <textarea
          ref={inputRef}
          aria-label="Tulis pesan"
          suppressHydrationWarning
          rows={1}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            const el = event.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={status === "BOT" || csOpensLabel ? "Tulis pesan untuk SevaAI" : "Tulis pesan untuk tim CS"}
          disabled={!conversationId}
          className={`block w-full resize-none bg-transparent px-4 pt-3.5 text-[15px] leading-6 text-text-primary outline-none placeholder:text-text-secondary/80 disabled:cursor-not-allowed ${empty ? "min-h-[72px]" : "min-h-[44px]"}`}
        />
      )}
      <div className="flex items-center gap-1 px-2 pb-2">
        <button
          type="button"
          aria-label="Lampirkan foto atau voice note"
          title="Lampirkan foto atau voice note"
          disabled={!conversationId || sending || recording != null}
          onClick={() => fileRef.current?.click()}
          className="grid size-9 place-items-center rounded-xl text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary disabled:opacity-40"
        >
          <Plus className="size-[18px]" />
        </button>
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
        <span className="ml-1 hidden text-[11px] text-text-secondary md:inline-flex md:items-center md:gap-1">
          <span className="kbd-chip">Enter</span> kirim · <span className="kbd-chip">Shift</span>+<span className="kbd-chip">Enter</span> baris baru
        </span>
        <span className="flex-1" />
        <button
          type="button"
          aria-label={recording != null ? "Hentikan dan kirim rekaman" : "Rekam voice note"}
          title={recording != null ? "Hentikan dan kirim rekaman" : "Rekam voice note"}
          disabled={!conversationId || sending}
          onClick={recording != null ? stopRecording : startRecording}
          className={`grid size-9 place-items-center rounded-xl transition-colors disabled:opacity-40 ${
            recording != null ? "bg-danger text-white" : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary"
          }`}
        >
          {recording != null ? <Square className="size-3.5 fill-current" /> : <Mic className="size-[18px]" />}
        </button>
        <button
          type="submit"
          aria-label="Kirim pesan"
          disabled={!conversationId || !text.trim() || sending || recording != null}
          className="grid size-9 place-items-center rounded-xl bg-accent text-white transition-colors hover:bg-accent-strong disabled:bg-surface-secondary disabled:text-text-secondary"
        >
          {sending ? <Spinner size="sm" color="current" /> : <ArrowUp className="size-[18px]" />}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      {/* Desktop Sidebar aligned with Console AppSidebar — smoothly collapsible */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarOpen ? 264 : 0, opacity: sidebarOpen ? 1 : 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden={!sidebarOpen}
        className={`hidden shrink-0 overflow-hidden bg-ink text-white lg:block ${
          sidebarOpen ? "border-r border-white/10" : "pointer-events-none border-r-0"
        }`}
      >
        <div className="flex h-full w-[264px] flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
          <Link href="/" aria-label="Kembali ke halaman pembuka">
            <Logo tone="dark" />
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Tutup sidebar"
            title="Tutup sidebar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <PanelLeftClose className="size-4" />
          </button>
        </div>

        {/* Everything between the header and the profile footer scrolls as one, so a short window never
            squeezes "Pesan Anda" into a half-visible row. The bottom fades to show there is more. */}
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]">
        <nav aria-label="Navigasi simulator" className="space-y-0.5 px-2 pt-1">
          <button
            type="button"
            onClick={() => void createSession(profile)}
            disabled={creatingSession || !partnerId}
            className="flex h-9 w-full items-center gap-3 rounded-[9px] bg-white/[0.08] px-2.5 text-left text-sm text-white transition-colors hover:bg-white/[0.12] disabled:opacity-50"
          >
            <Plus className="size-[18px] text-white/80" />
            Percakapan baru
          </button>
          <Link href="/dashboard" className="flex h-9 items-center gap-3 rounded-[9px] px-2.5 text-sm text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white">
            <LayoutDashboard className="size-[18px] text-white/60" />
            Konsol CS
          </Link>
          <Link href="/inbox" className="flex h-9 items-center gap-3 rounded-[9px] px-2.5 text-sm text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white">
            <Inbox className="size-[18px] text-white/60" />
            Inbox CS
          </Link>
          <Link href="/" className="flex h-9 items-center gap-3 rounded-[9px] px-2.5 text-sm text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white">
            <PlayCircle className="size-[18px] text-white/60" />
            Putar ulang intro
          </Link>
        </nav>

        <div className="mt-6 px-2">
          <p className="mb-1.5 px-2.5 text-xs text-white/50">Mitra</p>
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

        <div className="mt-6 px-2">
          <p className="mb-1.5 px-2.5 text-xs text-white/50">Simulasikan sebagai</p>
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
                  title={item.hint}
                  className={`flex h-9 w-full items-center gap-3 rounded-[9px] px-2.5 text-left text-sm transition-colors disabled:opacity-50 ${
                    active ? "bg-white/[0.08] text-white" : "text-white/80 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <UserRound className={`size-[18px] ${active ? "text-mint-strong" : "text-white/60"}`} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {active && <Check className="size-4 text-mint-strong" />}
                </button>
              );
            })}
          </div>
          <div className="mt-6">
            <p className="mb-1.5 px-2.5 text-xs text-white/50">Masuk dari</p>
            <AppSelect
              ariaLabel="Masuk dari"
              items={entryItems}
              value={entry}
              onChange={(id) => id && id !== entry && void createSession(profile, id)}
              isDisabled={creatingSession || !partnerId}
              className="w-full"
              triggerClassName="!h-9 !rounded-[9px] !border-white/15 !bg-white/[0.07] !text-[13px] !font-medium !text-white !shadow-none hover:!bg-white/[0.12] [&_*]:!text-white"
            />
          </div>
          {customerNumber && <DemoCustomerId customerNumber={customerNumber} tone="dark" />}
          {demoMode && <AfterHoursSwitch on={afterHours} onChange={setAfterHours} tone="dark" />}
          {partnerId && <DemoResetButton onPress={() => setResetOpen(true)} note={resetNote} tone="dark" />}
        </div>

        <div className="mt-6 px-2">
          <p className="mb-1.5 px-2.5 text-xs text-white/50">Pesan Anda</p>
          <div className="space-y-0.5">
            {customerMessages.slice(-8).reverse().map((message) => (
              <button
                key={message.id}
                type="button"
                onClick={() => jumpTo(message.id)}
                title={message.content}
                aria-label={`Lompat ke pesan: ${message.content}`}
                className="block h-9 w-full truncate rounded-[9px] px-2.5 text-left text-sm leading-9 text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {message.content}
              </button>
            ))}
            {customerMessages.length === 0 && (
              <p className="px-2.5 py-1.5 text-sm leading-5 text-white/50">Belum ada pesan di sesi ini</p>
            )}
          </div>
        </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-white/[0.08] px-4 py-3" title="Gunakan data fiktif. Foto dan suara hanya diproses sementara">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-mint-strong text-xs font-semibold text-ink" aria-hidden="true">
            {(profiles.find((p) => p.id === profile)?.label ?? "P").replace("Pelanggan ", "").charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm leading-5 text-white/85">{profiles.find((p) => p.id === profile)?.label}</span>
            <span className="block text-xs leading-4 text-white/50">Data demo</span>
          </span>
        </div>
        </div>
      </motion.aside>

      {/* Main chat pane */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className={`z-10 flex h-14 shrink-0 items-center gap-2.5 bg-canvas px-3 md:px-6 ${empty ? "" : "border-b border-border"}`}>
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
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                aria-label="Buka sidebar"
                title="Buka sidebar"
                className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition-colors hover:border-accent/40 hover:text-accent lg:inline-flex"
              >
                <PanelLeftOpen className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text-primary">{partnerName}</p>
            <p className="truncate text-[11px] text-text-secondary sm:text-xs">{headerSubtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Pill tone={statusInfo.tone} size="xs" dot>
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
              <div className="my-auto w-full py-6 md:py-10">
                <motion.h1
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center justify-center gap-3 text-balance text-center font-heading text-[28px] sm:flex-row font-medium leading-tight tracking-tight text-text-primary sm:text-[34px] md:text-[38px]"
                >
                  <LogoMark className="h-9 w-auto shrink-0 sm:h-10" />
                  Ada yang bisa kami bantu?
                </motion.h1>

                <div className="mx-auto mt-7 max-w-[720px]">
                  {errorAlert}
                  {composer}
                  {/* Mitra and profile also live in the sidebar; repeated here when it is hidden (phones, folded sidebar). */}
                  <div className={`mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 ${sidebarOpen ? "lg:hidden" : ""}`}>
                    <AppSelect
                      ariaLabel="Pilih mitra"
                      items={partners.map((p) => ({ id: p.id, label: partnerLabel(p.name), description: partnerNote(p.name) }))}
                      value={partnerId}
                      onChange={(id) => id && setPartnerId(id)}
                      isDisabled={partnersLoading || partners.length === 0}
                      placeholder={partnersLoading ? "Memuat…" : "Pilih mitra"}
                      className="min-w-0"
                      triggerClassName="!h-8 !min-w-0 !gap-1.5 !border-0 !bg-transparent !px-2 !text-sm !font-medium !text-text-primary !shadow-none hover:!bg-surface-secondary"
                    />
                    <AppSelect
                      ariaLabel="Simulasikan sebagai"
                      items={profiles.map((p) => ({ id: p.id, label: p.label, description: p.hint }))}
                      value={profile}
                      onChange={(id) => id && id !== profile && void createSession(id)}
                      isDisabled={creatingSession || !partnerId}
                      className="min-w-0"
                      triggerClassName="!h-8 !min-w-0 !gap-1.5 !border-0 !bg-transparent !px-2 !text-sm !font-medium !text-text-secondary !shadow-none hover:!bg-surface-secondary"
                    />
                    <AppSelect
                      ariaLabel="Masuk dari"
                      items={entryItems}
                      value={entry}
                      onChange={(id) => id && id !== entry && void createSession(profile, id)}
                      isDisabled={creatingSession || !partnerId}
                      className="min-w-0"
                      triggerClassName="!h-8 !min-w-0 !gap-1.5 !border-0 !bg-transparent !px-2 !text-sm !font-medium !text-text-secondary !shadow-none hover:!bg-surface-secondary"
                    />
                  </div>
                </div>

                <div className="mx-auto mt-10 max-w-[720px]">
                  <p className="mb-3 px-1 text-sm text-text-secondary">Mulai dari topik</p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                    {suggestions.map((s, index) => (
                      <motion.button
                        key={s.label}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.06 + index * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        onClick={() => pickSuggestion(s)}
                        disabled={!conversationId || sending}
                        className="group flex flex-col overflow-hidden rounded-[14px] border border-border bg-surface text-left transition-colors hover:border-accent/40 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span className="flex h-16 items-end bg-canvas px-3.5 pb-2.5 text-text-secondary transition-colors group-hover:text-accent sm:h-20">
                          <span className="grid size-8 place-items-center rounded-[9px] border border-border bg-surface">{s.icon}</span>
                        </span>
                        <span className="block border-t border-border px-3.5 py-2.5">
                          <span className="block truncate text-sm font-medium text-text-primary">{s.label}</span>
                          <span className="mt-0.5 block truncate text-xs text-text-secondary">{s.detail}</span>
                        </span>
                      </motion.button>
                    ))}
                  </div>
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
                              <RichContent message={message} onAction={!isCustomer ? sendAction : undefined} disabled={sending || (!isVisitDone(message) && ((status !== "BOT" && !csOpensLabel) || (index !== lastBotIndex && !isPromo(message))))} />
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
                        {showWorking ? <span className="text-xs text-text-secondary">SevaAI sedang {working}…</span> : <span className="sr-only">SevaAI sedang mengetik</span>}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {status !== "BOT" && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex justify-center pt-1">
                      <span className="inline-flex items-center gap-2 rounded-full border border-warning-fg/20 bg-warning-bg px-3 py-1.5 text-xs font-medium text-warning-fg">
                        <Headset className="size-3.5" />
                        {status === "NEEDS_HUMAN" && csOpensLabel
                          ? `${QUEUED_NEXT_SHIFT} · CS akan membalas ${csOpensLabel}. Bot tetap menjawab info umum.`
                          : status === "NEEDS_HUMAN"
                            ? "Menghubungkan ke tim CS… bot dijeda." : status === "HUMAN" ? "Anda sedang dilayani tim CS." : "Percakapan selesai."}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Docked composer + quick prompt chips (the welcome screen shows the composer in the middle) */}
        {!empty && (
        <div className="relative shrink-0 bg-canvas px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-5">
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
            {errorAlert}
            {composer}
            <p className="mt-2 text-center text-[11px] leading-4 text-text-secondary">SevaAI dapat keliru. Informasi penting dikonfirmasi oleh tim CS</p>
          </div>
        </div>
        )}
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

              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-text-primary">Masuk dari</p>
                <AppSelect
                  ariaLabel="Masuk dari"
                  items={entryItems}
                  value={entry}
                  onChange={(id) => {
                    if (!id || id === entry) return;
                    setMenuOpen(false);
                    void createSession(profile, id);
                  }}
                  isDisabled={creatingSession || !partnerId}
                  className="w-full"
                />
              </div>

              {customerNumber && <DemoCustomerId customerNumber={customerNumber} tone="light" />}
              {demoMode && <AfterHoursSwitch on={afterHours} onChange={setAfterHours} tone="light" />}
              {partnerId && (
                <DemoResetButton
                  onPress={() => {
                    setMenuOpen(false);
                    setResetOpen(true);
                  }}
                  note={resetNote}
                  tone="light"
                />
              )}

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

      <ConfirmDialog
        open={resetOpen}
        title="Reset data demo?"
        description={`Tiket terbuka, kunjungan teknisi yang belum selesai, dan percakapan aktif milik pelanggan simulator di ${partnerName} akan ditutup, lalu percakapan baru dimulai. Riwayat pesan tetap tersimpan. Pelanggan lain tidak terpengaruh.`}
        confirmLabel="Reset demo"
        busy={resetBusy}
        onConfirm={() => void resetDemo()}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
