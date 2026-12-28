"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Button, Card, toast } from "@heroui/react";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { useInterval } from "@/hooks/useInterval";
import { api, errorMessage } from "@/lib/api";
import { numberFormat } from "@/lib/format";
import { ENTRY_POINTS, entryLink, type EntryPoint, type EntrySource } from "@/lib/entryPoints";
import PageHeader from "@/components/ui/PageHeader";
import { ErrorBanner, SkeletonGridCards } from "@/components/ui/States";
import { Stagger, StaggerItem } from "@/components/ui/motion";

type Stats = {
  sources: Array<{ source: EntrySource; conversations: number }>;
  activation: { started: number; done: number; dropped: number; consentService: number; consentPromo: number };
};

/** QR codes open the public demo, since a phone cannot reach a local dev server. */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://seva-client.vercel.app";

export default function EntryPointsPage() {
  const { partnerId } = usePartner();
  return <EntryPoints key={partnerId} partnerId={partnerId} />;
}

function EntryPoints({ partnerId }: { partnerId: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    if (!partnerId) return;
    api<Stats>(`/api/entry-points?partnerId=${encodeURIComponent(partnerId)}`)
      .then((s) => {
        setStats(s);
        setError(null);
      })
      .catch((cause) => setError(errorMessage(cause, "Data pintu masuk gagal dimuat.")));
  }, [partnerId]);
  useEffect(load, [load]);
  useInterval(load, 15000);

  useEffect(() => {
    let alive = true;
    Promise.all(
      ENTRY_POINTS.map(async (e) => [e.slug, await QRCode.toDataURL(entryLink(SITE_URL, e.slug), { margin: 1, width: 320, color: { dark: "#092c35", light: "#ffffff" } })] as const),
    ).then((rows) => alive && setQr(Object.fromEntries(rows)));
    return () => {
      alive = false;
    };
  }, []);

  const count = (source: EntrySource) => stats?.sources.find((s) => s.source === source)?.conversations ?? 0;
  const a = stats?.activation;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pintu masuk"
        description="Lima jalan pelanggan sampai ke SevaAI di WhatsApp. Tiap pintu membuka chat dengan teks pembuka sendiri, jadi asal percakapan tercatat tanpa AI"
      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Activation funnel (data, not estimates). */}
      <Card className="rounded-[14px] border border-border bg-surface p-0 shadow-soft">
        <dl className="grid grid-cols-2 divide-border sm:grid-cols-4 sm:divide-x">
          <Figure label="Aktivasi dimulai" value={a?.started} />
          <Figure label="Aktivasi selesai" value={a?.done} note={a && a.started ? `${Math.round((a.done / a.started) * 100)}% dari yang dimulai` : undefined} />
          <Figure label="Setuju dikabari" value={a?.consentService} note="Gangguan, maintenance, teknisi" />
          <Figure label="Setuju info promo" value={a?.consentPromo} note={a && a.dropped ? `${a.dropped} berhenti di tengah` : "Persetujuan terpisah"} />
        </dl>
      </Card>

      {!stats && !error ? (
        <SkeletonGridCards count={5} />
      ) : (
        <Stagger className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {ENTRY_POINTS.map((e) => (
            <StaggerItem key={e.slug}>
              <EntryCard entry={e} qr={qr[e.slug]} conversations={count(e.source)} />
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <p className="text-xs text-text-secondary">
        Kode QR membuka {SITE_URL.replace(/^https?:\/\//, "")}/chat dengan sumber kanal (data demo). Percakapan dihitung bila pelanggan sudah menulis pesan; di WhatsApp sungguhan tautannya menjadi wa.me dengan teks yang sama.
      </p>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value?: number; note?: string }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-xs font-medium text-text-secondary">{label}</dt>
      <dd className="mt-1 font-heading text-2xl font-semibold leading-none tabular-nums text-text-primary">{value === undefined ? "—" : numberFormat.format(value)}</dd>
      {note && <dd className="mt-1.5 text-xs text-text-secondary">{note}</dd>}
    </div>
  );
}

function EntryCard({ entry: e, qr, conversations }: { entry: EntryPoint; qr?: string; conversations: number }) {
  const [copied, setCopied] = useState(false);
  const link = entryLink(SITE_URL, e.slug);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.danger("Tautan gagal disalin");
    }
  };

  return (
    <Card className="flex h-full flex-col rounded-[14px] border border-border bg-surface p-0 shadow-soft">
      <div className="flex gap-4 p-4 sm:p-5">
        <div className="shrink-0">
          <div className="grid size-28 place-items-center overflow-hidden rounded-xl border border-border bg-white p-1.5 sm:size-32">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL
              <img src={qr} alt={`Kode QR ${e.label}`} className="size-full" />
            ) : (
              <span className="size-full animate-pulse rounded-lg bg-surface-secondary" />
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-heading text-[15px] font-semibold text-text-primary">{e.label}</h2>
            <span className="shrink-0 text-right">
              <span className="block font-heading text-lg font-semibold leading-none tabular-nums text-text-primary">{numberFormat.format(conversations)}</span>
              <span className="text-[11px] text-text-secondary">percakapan</span>
            </span>
          </div>
          <p className="mt-0.5 text-xs text-text-secondary">{e.where}</p>
          <p className="mt-3 text-sm leading-6 text-text-primary">{e.copy}</p>
        </div>
      </div>
      <div className="mt-auto space-y-3 border-t border-border/70 px-4 pb-4 pt-3 sm:px-5">
        <p className="flex items-start gap-2 text-xs text-text-secondary">
          <MessageCircle className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Teks pembuka: <span className="font-mono text-text-primary">{e.prefill}</span>
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/chat?src=${e.slug}`}
            target="_blank"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-white outline-none transition-colors hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <ExternalLink className="size-3.5" />
            Coba di simulator
          </Link>
          <Button size="sm" variant="secondary" onPress={copy}>
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Tersalin" : "Salin tautan"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
