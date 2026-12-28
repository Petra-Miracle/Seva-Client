"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, AvatarFallback, Button, Input, Spinner, toast } from "@heroui/react";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Bot,
  CornerDownLeft,
  Hand,
  IdCard,
  Inbox as InboxIcon,
  LockKeyhole,
  MapPin,
  MessageSquareDashed,
  Phone,
  SendHorizontal,
  Sparkles,
  Ticket,
  UserRound,
  X,
} from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage } from "@/lib/api";
import {
  clock,
  CONVERSATION_STATUS,
  fullDate,
  HANDOFF_REASON,
  QUEUED_NEXT_SHIFT,
  isQueuedNextShift,
  initials,
  INVOICE_STATUS,
  LIFECYCLE,
  CONVERSATION_SOURCE,
  maskedNote,
  PRIORITY,
  promoConsent,
  rupiah,
  SENTIMENT,
  serviceConsent,
  SENDER_HINT,
  SENDER_LABEL,
  senderLabel,
  STAGE,
  SUBSCRIPTION_STATUS,
  timeAgo,
} from "@/lib/format";
import Pill from "@/components/ui/Pill";
import SearchField from "@/components/ui/SearchField";
import { SegmentedControl } from "@/components/ui/motion";
import { EmptyState, ErrorBanner, SkeletonInbox, SkeletonRows } from "@/components/ui/States";
import RichContent, { isRich, type ChatMessage } from "@/components/chat/RichContent";

type Customer = {
  id: string;
  name: string;
  phone: string;
  customerNumber?: string;
  village?: string | null;
  lifecycleStage: string;
  serviceOptIn?: boolean;
  marketingOptIn: boolean;
  marketingOptOutAt?: string | null;
  subscriptions?: {
    id: string;
    status: string;
    package?: { name: string; speedMbps: number; monthlyPrice: number };
    invoices?: { id: string; amount: number; dueDate: string; status: string; period: string }[];
  }[];
  _count?: { tickets: number };
};

type Conversation = {
  id: string;
  status: string;
  stage: string;
  handoffReason?: string | null;
  /** Fase 3: handed off after hours, waits for the next shift. */
  queuedForNextShift?: boolean;
  /** Progress 3 Fase 6: entry point (DIRECT when none). */
  source?: string;
  summary?: string | null;
  priority?: "NORMAL" | "HIGH" | "URGENT";
  sentimentEnd?: "POSITIVE" | "NEUTRAL" | "NEGATIVE" | null;
  satisfied?: boolean | null;
  createdAt: string;
  customer?: Customer;
  messages?: ChatMessage[];
};


type Filter = "ALL" | "NEEDS_HUMAN" | "HUMAN" | "BOT" | "CLOSED";
const VALID_FILTERS = new Set<Filter>(["ALL", "NEEDS_HUMAN", "HUMAN", "BOT", "CLOSED"]);

const avatarTone = [
  "bg-accent-soft text-accent-strong",
  "bg-stage-serve-bg text-stage-serve-fg",
  "bg-stage-retain-bg text-stage-retain-fg",
  "bg-warning-bg text-warning-fg",
];
const toneFor = (id: string) => avatarTone[id.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % avatarTone.length];

function CustomerAvatar({ customer, size = "md" }: { customer?: Customer; size?: "sm" | "md" }) {
  return (
    <Avatar size={size} className={`shrink-0 ${toneFor(customer?.id || "x")}`}>
      <AvatarFallback className="text-xs font-semibold">{initials(customer?.name)}</AvatarFallback>
    </Avatar>
  );
}

function ProfileRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 text-text-secondary">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-text-secondary">{label}</p>
        <div className="mt-0.5 text-sm font-medium text-text-primary">{value}</div>
      </div>
    </div>
  );
}

function CustomerProfileContent({ customer }: { customer: Customer }) {
  const subscription = customer.subscriptions?.[0];
  const invoice = subscription?.invoices?.[0];
  return (
    <div className="p-5">
      <div className="flex flex-col items-center border-b border-border pb-4 text-center">
        <Avatar size="lg" className={toneFor(customer.id)}>
          <AvatarFallback className="text-base font-semibold">{initials(customer.name)}</AvatarFallback>
        </Avatar>
        <p className="mt-3 font-heading text-base font-semibold text-text-primary">{customer.name}</p>
        <p className="text-xs text-text-secondary">{LIFECYCLE[customer.lifecycleStage] ?? customer.lifecycleStage}</p>
      </div>
      <div className="divide-y divide-border/70">
        <ProfileRow icon={<Phone className="size-4" />} label="Nomor HP" value={<span className="tabular-nums">{customer.phone}</span>} />
        {customer.customerNumber && (
          <ProfileRow icon={<IdCard className="size-4" />} label="ID pelanggan" value={<span className="font-mono text-sm tabular-nums">{customer.customerNumber}</span>} />
        )}
        {customer.village && <ProfileRow icon={<MapPin className="size-4" />} label="Desa / Kelurahan" value={customer.village} />}
        <ProfileRow
          icon={<UserRound className="size-4" />}
          label="Paket internet"
          value={
            subscription?.package ? (
              <>
                {subscription.package.name} · <span className="tabular-nums">{subscription.package.speedMbps} Mbps</span>
                <span className="block text-xs font-normal tabular-nums text-text-secondary">
                  {SUBSCRIPTION_STATUS[subscription.status] ?? subscription.status} · {rupiah(subscription.package.monthlyPrice)}/bln
                </span>
              </>
            ) : (
              <span className="font-normal text-text-secondary">Belum berlangganan</span>
            )
          }
        />
        <ProfileRow
          icon={<CornerDownLeft className="size-4 rotate-180" />}
          label="Tagihan terakhir"
          value={
            invoice ? (
              <span className="flex flex-wrap items-center gap-2 tabular-nums">
                {rupiah(invoice.amount)}
                <Pill tone={INVOICE_STATUS[invoice.status]?.tone ?? "neutral"} size="xs">
                  {INVOICE_STATUS[invoice.status]?.label ?? invoice.status}
                </Pill>
                <span className="block w-full text-xs font-normal text-text-secondary">Jatuh tempo {fullDate(invoice.dueDate)}</span>
              </span>
            ) : (
              <span className="font-normal text-text-secondary">Tidak ada</span>
            )
          }
        />
        <ProfileRow
          icon={<Ticket className="size-4" />}
          label="Tiket terbuka"
          value={
            <Link href="/tickets" className="tabular-nums text-accent hover:underline">
              {customer._count?.tickets ?? 0} tiket
            </Link>
          }
        />
        <ProfileRow
          icon={<BellRing className="size-4" />}
          label="Kabar layanan"
          value={<Pill tone={serviceConsent(customer).tone} size="xs">{serviceConsent(customer).label}</Pill>}
        />
        <ProfileRow
          icon={<Sparkles className="size-4" />}
          label="Info promo"
          value={
            <span className="flex flex-wrap items-center gap-2">
              <Pill tone={promoConsent(customer).tone} size="xs">{promoConsent(customer).label}</Pill>
              {!customer.marketingOptIn && customer.marketingOptOutAt && (
                <span className="block w-full text-xs font-normal text-text-secondary">Sejak {fullDate(customer.marketingOptOutAt)}</span>
              )}
            </span>
          }
        />
      </div>
    </div>
  );
}

/**
 * Consistent sender palette aligned with Simulator (/chat):
 * - Customer: dark ink bubble (matches customer's own bubble in /chat)
 * - CS Agent: solid brand accent teal
 * - AI: soft teal tint with hairline border
 * - Bot: neutral slate surface
 */
function MessageBubble({ message }: { message: ChatMessage }) {
  const fromCustomer = message.sender === "CUSTOMER";
  const isSystem = message.sender === "SYSTEM";

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <span className="max-w-[85%] rounded-lg border border-dashed border-border bg-surface px-3 py-1 text-center text-xs text-text-secondary">
          {message.content}
        </span>
      </div>
    );
  }

  const tone =
    fromCustomer
      ? "bg-ink text-white"
      : message.sender === "AGENT"
        ? "bg-accent text-white"
        : message.sender === "AI"
          ? "bg-accent-soft text-text-primary ring-1 ring-inset ring-accent/20"
          : "bg-surface text-text-primary ring-1 ring-inset ring-border";

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex ${fromCustomer ? "justify-start" : "justify-end"}`}
    >
      <div className={`max-w-[82%] sm:max-w-[74%] ${fromCustomer ? "" : "text-right"}`}>
        <p className={`mb-1 flex items-center gap-1.5 text-[11px] font-medium text-text-secondary ${fromCustomer ? "" : "justify-end"}`}>
          {message.sender === "AI" && <Sparkles className="size-3 text-accent" />}
          {message.sender === "BOT" && <Bot className="size-3" />}
          <span title={SENDER_HINT[message.sender]}>{senderLabel(message)}</span>
          {message.createdAt && <span className="tabular-nums opacity-75">· {clock(message.createdAt)}</span>}
        </p>
        <div
          className={`inline-block rounded-bubble px-3.5 py-2.5 text-left text-sm leading-6 shadow-soft ${tone} ${
            fromCustomer ? "rounded-tl-md" : "rounded-tr-md"
          }`}
        >
          {isRich(message) ? <RichContent message={message} /> : <p className="whitespace-pre-wrap">{message.content}</p>}
        </div>
        {maskedNote(message.payload) && (
          <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary">
            <LockKeyhole className="size-3" />
            {maskedNote(message.payload)}
          </p>
        )}
      </div>
    </motion.div>

  );
}

// Wrapped in Suspense because useSearchParams() requires a boundary with cacheComponents enabled.
export default function InboxPage() {
  return (
    <Suspense
      fallback={
        <div className="grid h-[calc(100dvh-6rem)] min-h-[540px] gap-4 lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[336px_1fr] 2xl:grid-cols-[348px_1fr_296px]">
          <div className="overflow-hidden rounded-[14px] border border-border bg-surface shadow-soft">
            <SkeletonInbox rows={6} className="pt-4" />
          </div>
          <div className="hidden rounded-[14px] border border-border bg-surface shadow-soft lg:block" />
          <div className="hidden rounded-[14px] border border-border bg-surface shadow-soft 2xl:block" />
        </div>
      }
    >
      <InboxWithParams />
    </Suspense>
  );
}

function InboxWithParams() {
  const { partnerId } = usePartner();
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get("status") as Filter | null;
  const urlFilter: Filter = rawStatus && VALID_FILTERS.has(rawStatus) ? rawStatus : "ALL";
  return <Inbox key={`${partnerId}:${urlFilter}`} partnerId={partnerId} initialFilter={urlFilter} />;
}

function Inbox({ partnerId, initialFilter }: { partnerId: string; initialFilter: Filter }) {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Conversation | null>(null);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<null | "takeover" | "return" | "reply">(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const loadList = useCallback(() => {
    if (!partnerId) return;
    api<Conversation[]>(`/api/conversations?partnerId=${encodeURIComponent(partnerId)}`)
      .then((rows) => {
        setConversations(rows);
        setListError(null);
      })
      .catch((cause) => setListError(errorMessage(cause, "Percakapan gagal dimuat.")));
  }, [partnerId]);

  const selectedIdRef = useRef<string | null>(null);
  const loadDetail = useCallback((id: string) => {
    api<Conversation>(`/api/conversations/${id}`)
      .then((row) => {
        if (selectedIdRef.current === id) setDetail(row);
      })
      .catch(() => {});
  }, []);

  const select = (id: string | null) => {
    selectedIdRef.current = id;
    setSelectedId(id);
    if (!id) setProfileOpen(false);
  };

  useEffect(loadList, [loadList]);
  useInterval(loadList, 8000);
  useInterval(() => selectedId && loadDetail(selectedId), selectedId ? 4000 : null);

  useEffect(() => {
    const count = detail?.messages?.length ?? 0;
    if (count !== lastCount.current) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: lastCount.current ? "smooth" : "auto" });
      lastCount.current = count;
    }
  }, [detail]);

  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [profileOpen]);

  const open = (id: string) => {
    select(id);
    lastCount.current = 0;
    const summary = conversations?.find((c) => c.id === id);
    setDetail(summary ? { ...summary, messages: undefined } : null);
    loadDetail(id);
  };

  const counts = useMemo(() => {
    const base = { ALL: 0, NEEDS_HUMAN: 0, HUMAN: 0, BOT: 0, CLOSED: 0 } as Record<Filter, number>;
    for (const c of conversations ?? []) {
      base.ALL += 1;
      if (c.status in base) base[c.status as Filter] += 1;
    }
    return base;
  }, [conversations]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (conversations ?? [])
      .filter((c) => filter === "ALL" || c.status === filter)
      .filter((c) => !q || c.customer?.name?.toLowerCase().includes(q) || c.customer?.phone?.includes(q) || c.messages?.[0]?.content?.toLowerCase().includes(q))
      .sort((a, b) => {
        // Fase 3: cases queued after hours open the next shift.
        const queued = Number(isQueuedNextShift(b)) - Number(isQueuedNextShift(a));
        if (queued) return queued;
        const rank = (c: Conversation) => PRIORITY[c.priority ?? "NORMAL"]?.rank ?? 0;
        const byPriority = rank(b) - rank(a);
        if (byPriority) return byPriority;
        const urgent = Number(b.status === "NEEDS_HUMAN") - Number(a.status === "NEEDS_HUMAN");
        if (urgent) return urgent;
        const at = (c: Conversation) => new Date(c.messages?.[0]?.createdAt || c.createdAt).getTime();
        return at(b) - at(a);
      });
  }, [conversations, filter, query]);

  const act = async (kind: "takeover" | "return") => {
    if (!selectedId) return;
    setBusy(kind);
    try {
      await api(`/api/conversations/${selectedId}/${kind === "takeover" ? "takeover" : "return-to-bot"}`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      toast.success(kind === "takeover" ? "Percakapan diambil alih" : "Percakapan dikembalikan ke bot", {
        description: kind === "takeover" ? "Bot berhenti membalas. Anda bisa membalas pelanggan sekarang." : "Bot akan melanjutkan percakapan.",
      });
      loadDetail(selectedId);
      loadList();
    } catch (cause) {
      toast.danger("Aksi gagal", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setBusy(null);
    }
  };

  const sendReply = async () => {
    const content = reply.trim();
    if (!selectedId || !content) return;
    setBusy("reply");
    try {
      await api(`/api/conversations/${selectedId}/reply`, { method: "POST", body: JSON.stringify({ content }) });
      setReply("");
      loadDetail(selectedId);
      loadList();
    } catch (cause) {
      toast.danger("Balasan gagal dikirim", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setBusy(null);
    }
  };

  const customer = detail?.customer;
  const status = detail ? CONVERSATION_STATUS[detail.status] : null;
  const stage = detail ? STAGE[detail.stage] : null;

  return (
    <div className="relative grid h-[calc(100dvh-6rem)] min-h-[540px] gap-4 lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[336px_1fr] 2xl:grid-cols-[348px_1fr_296px]">
      {/* Conversation list */}
      <section
        className={`flex min-h-0 flex-col overflow-hidden rounded-[14px] border border-border bg-surface shadow-soft ${selectedId ? "hidden lg:flex" : "flex"}`}
      >
        <div className="space-y-3 border-b border-border p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-heading text-base font-semibold text-text-primary">Inbox</h1>
              <p className="text-xs tabular-nums text-text-secondary">{counts.ALL} percakapan</p>
            </div>
            {counts.NEEDS_HUMAN > 0 && (
              <Pill tone="warning" size="xs" dot pulse>
                <span className="tabular-nums">{counts.NEEDS_HUMAN}</span> perlu CS
              </Pill>
            )}
          </div>
          <SearchField
            ariaLabel="Cari percakapan"
            value={query}
            onChange={setQuery}
            placeholder="Cari nama, nomor, pesan…"
          />
          <SegmentedControl<Filter>
            id="inbox-filter"
            size="sm"
            className="w-full"
            ariaLabel="Filter status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ALL", label: "Semua", count: counts.ALL },
              { value: "NEEDS_HUMAN", label: "Perlu CS", count: counts.NEEDS_HUMAN },
              { value: "HUMAN", label: "CS", count: counts.HUMAN },
              { value: "BOT", label: "Bot", count: counts.BOT },
              { value: "CLOSED", label: "Selesai", count: counts.CLOSED },
            ]}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {listError && <div className="p-2"><ErrorBanner message={listError} onRetry={loadList} /></div>}
          {!conversations && !listError && <SkeletonInbox rows={6} />}
          {conversations && visible.length === 0 && (
            <EmptyState
              icon={<InboxIcon className="size-5" />}
              title={query || filter !== "ALL" ? "Tidak ada yang cocok" : "Inbox masih kosong"}
              description={query || filter !== "ALL" ? "Ubah kata kunci atau filter status." : "Percakapan dari Simulator akan muncul di sini."}
              action={!query && filter === "ALL" ? <Link href="/chat" className="text-sm font-semibold text-accent hover:underline">Buka Simulator →</Link> : undefined}
            />
          )}
          <AnimatePresence initial={false}>
            {visible.map((c) => {
              const active = selectedId === c.id;
              const last = c.messages?.[0];
              const s = CONVERSATION_STATUS[c.status];
              const hasHighPriority = c.priority && c.priority !== "NORMAL";
              return (
                <motion.button
                  layout
                  key={c.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  type="button"
                  onClick={() => open(c.id)}
                  className={`relative mb-0.5 flex w-full items-start gap-2.5 rounded-[10px] p-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40 ${
                    active ? "bg-accent-soft/80" : "hover:bg-surface-secondary"
                  }`}
                >
                  {c.status === "NEEDS_HUMAN" && <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-full bg-[var(--warning)]" />}
                  <CustomerAvatar customer={c.customer} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-text-primary">{c.customer?.name ?? "Pelanggan"}</span>
                      <span className="shrink-0 text-[11px] tabular-nums text-text-secondary">{timeAgo(last?.createdAt || c.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-text-secondary">
                      {last ? `${last.sender === "CUSTOMER" ? "" : `${SENDER_LABEL[last.sender] ?? last.sender}: `}${last.content}` : "Belum ada pesan"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {hasHighPriority && (
                        <Pill tone={PRIORITY[c.priority!].tone} size="xs">
                          {c.priority === "URGENT" ? "Mendesak" : "Tinggi"}
                        </Pill>
                      )}
                      {isQueuedNextShift(c) ? (
                        <Pill tone="warning" size="xs" dot>
                          {QUEUED_NEXT_SHIFT}
                        </Pill>
                      ) : (
                        s && <Pill tone={s.tone} size="xs" dot={c.status === "NEEDS_HUMAN"}>{s.label}</Pill>
                      )}
                      {c.source && c.source !== "DIRECT" && (
                        <span className="text-[11px] text-text-secondary">via {CONVERSATION_SOURCE[c.source] ?? c.source}</span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      </section>

      {/* Conversation detail */}
      <section className={`min-h-0 flex-col overflow-hidden rounded-[14px] border border-border bg-surface shadow-soft ${selectedId ? "flex" : "hidden lg:flex"}`}>
        {!selectedId || !detail ? (
          <EmptyState
            className="my-auto"
            icon={<MessageSquareDashed className="size-5" />}
            title="Pilih percakapan"
            description="Percakapan yang perlu CS ditandai garis oranye dan selalu tampil di paling atas."
          />
        ) : (
          <>
            <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 py-3 md:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Button isIconOnly size="sm" variant="ghost" aria-label="Kembali ke daftar" className="lg:hidden" onPress={() => select(null)}>
                  <ArrowLeft className="size-4" />
                </Button>
                <CustomerAvatar customer={customer} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">{customer?.name}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {status && <Pill tone={status.tone} size="xs" dot>{status.label}</Pill>}
                    {detail.priority && detail.priority !== "NORMAL" && <Pill tone={PRIORITY[detail.priority].tone} size="xs">{PRIORITY[detail.priority].label}</Pill>}
                    {detail.sentimentEnd && <Pill tone={SENTIMENT[detail.sentimentEnd].tone} size="xs">{SENTIMENT[detail.sentimentEnd].label}</Pill>}
                    {stage && <Pill tone={stage.tone} size="xs">{stage.label}</Pill>}
                    {detail.source && detail.source !== "DIRECT" && <Pill tone="neutral" size="xs">via {CONVERSATION_SOURCE[detail.source] ?? detail.source}</Pill>}
                    {detail.satisfied != null && <Pill tone={detail.satisfied ? "success" : "warning"} size="xs">{detail.satisfied ? "Terbantu" : "Belum terbantu"}</Pill>}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {customer && (
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label="Lihat profil pelanggan"
                    className="2xl:hidden"
                    onPress={() => setProfileOpen(true)}
                  >
                    <UserRound className="size-3.5" />
                    <span className="hidden sm:inline">Profil</span>
                  </Button>
                )}
                {detail.status === "HUMAN" ? (
                  <Button size="sm" variant="secondary" onPress={() => act("return")} isDisabled={busy !== null}>
                    {busy === "return" ? <Spinner size="sm" color="current" /> : <Bot className="size-3.5" />}
                    <span className="hidden sm:inline">Kembalikan ke bot</span>
                    <span className="sm:hidden">Ke bot</span>
                  </Button>
                ) : (
                  <Button size="sm" variant="primary" onPress={() => act("takeover")} isDisabled={busy !== null}>
                    {busy === "takeover" ? <Spinner size="sm" color="current" /> : <Hand className="size-3.5" />}
                    Ambil alih
                  </Button>
                )}
              </div>
            </header>

            <AnimatePresence>
              {detail.handoffReason && detail.status !== "BOT" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mx-4 mt-3 flex items-start gap-2.5 rounded-xl border border-warning-fg/20 bg-warning-bg px-3.5 py-2.5 md:mx-5">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-fg" />
                    <div className="min-w-0 text-xs">
                      <p className="font-semibold text-warning-fg">{isQueuedNextShift(detail) ? `${QUEUED_NEXT_SHIFT} · diserahkan di luar jam kerja` : "Bot menyerahkan percakapan ini"}</p>
                      <p className="mt-0.5 text-text-secondary">Alasan: {HANDOFF_REASON[detail.handoffReason] ?? detail.handoffReason}</p>
                      {detail.summary && (
                        <details className="mt-1">
                          <summary className="cursor-pointer font-semibold text-warning-fg">Ringkasan otomatis</summary>
                          <p className="mt-1 whitespace-pre-line leading-5 text-text-secondary">{detail.summary}</p>
                        </details>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div ref={scrollRef} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-canvas/70 px-4 py-5 md:px-6">
              {!detail.messages && <SkeletonRows rows={4} />}
              {detail.messages?.length === 0 && <p className="py-10 text-center text-sm text-text-secondary">Belum ada pesan.</p>}
              {detail.messages?.map((message) => <MessageBubble key={message.id} message={message} />)}
            </div>

            {detail.status === "HUMAN" ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendReply();
                }}
                className="flex items-center gap-2 border-t border-border bg-surface p-3"
              >
                <Input
                  aria-label="Balasan untuk pelanggan"
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Tulis balasan untuk pelanggan…"
                  className="min-w-0 flex-1"
                />
                <Button type="submit" variant="primary" isDisabled={busy === "reply" || !reply.trim()}>
                  {busy === "reply" ? <Spinner size="sm" color="current" /> : <SendHorizontal className="size-4" />}
                  <span className="hidden sm:inline">Kirim</span>
                </Button>
              </form>
            ) : (
              <div className="flex items-center justify-center gap-2 border-t border-border bg-surface-secondary/50 px-4 py-3 text-xs text-text-secondary">
                <CornerDownLeft className="size-3.5" />
                Klik &ldquo;Ambil alih&rdquo; untuk membalas pelanggan secara langsung.
              </div>
            )}
          </>
        )}
      </section>

      {/* Desktop 2xl+ customer profile column */}
      <aside className="hidden min-h-0 overflow-y-auto rounded-[14px] border border-border bg-surface shadow-soft 2xl:block">
        {customer ? (
          <motion.div key={customer.id} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }}>
            <CustomerProfileContent customer={customer} />
          </motion.div>
        ) : (
          <EmptyState className="h-full" icon={<UserRound className="size-5" />} title="Profil pelanggan" description="Detail pelanggan tampil saat percakapan dipilih." />
        )}
      </aside>

      {/* Slide-over profile drawer for < 2xl screens (laptop, tablet, mobile) */}
      <AnimatePresence>
        {profileOpen && customer && (
          <motion.div
            className="fixed inset-0 z-50 2xl:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <div className="absolute inset-0 bg-ink/45" onClick={() => setProfileOpen(false)} aria-hidden="true" />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Profil pelanggan"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="absolute inset-y-0 right-0 flex w-[320px] max-w-[90vw] flex-col border-l border-border bg-surface shadow-[var(--overlay-shadow)]"
            >
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
                <h2 className="font-heading text-sm font-semibold text-text-primary">Profil pelanggan</h2>
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  aria-label="Tutup profil pelanggan"
                  autoFocus
                  className="grid size-8 place-items-center rounded-lg border border-border text-text-secondary transition hover:bg-surface-secondary hover:text-text-primary"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <CustomerProfileContent customer={customer} />
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
