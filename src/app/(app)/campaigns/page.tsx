"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Card, Input, Label, Spinner, TextArea, TextField, toast } from "@heroui/react";
import { AlertCircle, CheckCheck, Eye, Filter, Megaphone, MessageSquareText, Plus, Rocket, Send, ShieldCheck, Users } from "lucide-react";
import { usePartner } from "@/hooks/usePartner";
import { api, errorMessage } from "@/lib/api";
import { CAMPAIGN_STATUS, describeRules, initials, numberFormat, TEMPLATE_CATEGORY } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import Pill from "@/components/ui/Pill";
import AppSelect from "@/components/ui/AppSelect";
import { FadeIn, Stagger, StaggerItem } from "@/components/ui/motion";
import { EmptyState, ErrorBanner, SkeletonGridCards, SkeletonRows } from "@/components/ui/States";

type Segment = { id: string; name: string; rules: Record<string, unknown> };
type Template = { id: string; name: string; category: string; body: string };
type Recipient = { id: string; sentAt?: string | null; repliedAt?: string | null; converted: boolean };
type Campaign = {
  id: string;
  name: string;
  goal: string;
  status: string;
  segment?: Segment;
  template?: Template;
  recipients?: Recipient[];
};
type Preview = { count: number; customers: { id: string; name: string }[] };
type RunResult = { sent: number; total: number; skipped: number };

function PreviewStrip({ preview }: { preview: Preview }) {
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
      <div className="mt-3 flex items-center gap-3 rounded-xl bg-accent-soft/70 px-3 py-2">
        <div className="flex -space-x-2">
          {preview.customers.slice(0, 5).map((c) => (
            <span key={c.id} title={c.name} className="grid size-6 place-items-center rounded-full border-2 border-white bg-white text-[10px] font-semibold text-accent-strong">
              {initials(c.name)}
            </span>
          ))}
        </div>
        <p className="text-xs text-accent-strong">
          <span className="font-semibold tabular-nums">{numberFormat.format(preview.count)} pelanggan</span> cocok saat ini
        </p>
      </div>
    </motion.div>
  );
}

/**
 * Message templates. A reminder (UTILITY) with promotional words is rejected by the backend, because
 * Meta bills such a reminder at the marketing rate; the reason is shown under the form.
 */
function TemplatesCard({ partnerId, templates, onSaved }: { partnerId: string; templates: Template[]; onSaved: () => void }) {
  const [draft, setDraft] = useState({ name: "", category: "UTILITY", body: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const canSave = Boolean(draft.name.trim() && draft.body.trim());

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setFormError(null);
    try {
      await api("/api/templates", { method: "POST", body: JSON.stringify({ partnerId, ...draft }) });
      toast.success("Template disimpan");
      setDraft({ name: "", category: draft.category, body: "" });
      onSaved();
    } catch (cause) {
      setFormError(errorMessage(cause, "Template gagal disimpan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="rounded-[14px] border border-border bg-surface p-0 shadow-soft">
      <div className="border-b border-border px-5 py-3.5">
        <h2 className="font-heading text-[15px] font-medium text-text-primary">Template pesan</h2>
        <p className="text-xs text-text-secondary">Pengingat untuk kabar layanan, Penawaran untuk promosi. Penawaran selalu membawa tombol Berhenti promo</p>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <TextField value={draft.name} onChange={(name) => setDraft((d) => ({ ...d, name }))}>
            <Label>Nama template</Label>
            <Input placeholder="Mis. Pengingat jatuh tempo" />
          </TextField>
          <AppSelect
            label="Kategori"
            items={[
              { id: "UTILITY", label: TEMPLATE_CATEGORY.UTILITY, description: "Tagihan, gangguan, jadwal. Tanpa promosi" },
              { id: "MARKETING", label: TEMPLATE_CATEGORY.MARKETING, description: "Promo dan penawaran paket" },
            ]}
            value={draft.category}
            onChange={(category) => category && setDraft((d) => ({ ...d, category }))}
          />
          <TextField
            value={draft.body}
            onChange={(body) => {
              setDraft((d) => ({ ...d, body }));
              setFormError(null);
            }}
            isInvalid={Boolean(formError)}
          >
            <Label>Isi pesan</Label>
            <TextArea rows={4} placeholder="Halo Kak {{nama}}, tagihan paket {{paket}} jatuh tempo besok." />
          </TextField>
          {formError && (
            <p role="alert" className="flex items-start gap-1.5 text-xs leading-5 text-danger-fg">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {formError}
            </p>
          )}
          <Button variant="secondary" className="w-full" isDisabled={!canSave || saving} onPress={save}>
            {saving ? <Spinner size="sm" color="current" /> : <Plus className="size-4" />}
            Simpan template
          </Button>
        </div>
        <ul className="divide-y divide-border/70 self-start rounded-xl border border-border">
          {templates.length === 0 && <li className="px-4 py-3 text-sm text-text-secondary">Belum ada template.</li>}
          {templates.map((t) => (
            <li key={t.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm font-medium text-text-primary">{t.name}</p>
                <span className="shrink-0 text-xs text-text-secondary">{TEMPLATE_CATEGORY[t.category] ?? t.category}</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-text-secondary">{t.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export default function CampaignsPage() {
  const { partnerId } = usePartner();
  return <Campaigns key={partnerId} partnerId={partnerId} />;
}

function Campaigns({ partnerId }: { partnerId: string }) {
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", goal: "", segmentId: "", templateId: "" });
  const [saving, setSaving] = useState(false);
  const [creatingSegment, setCreatingSegment] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, RunResult>>({});

  const load = useCallback(() => {
    if (!partnerId) return;
    const q = `partnerId=${encodeURIComponent(partnerId)}`;
    Promise.all([
      api<Segment[]>(`/api/segments?${q}`),
      api<Template[]>(`/api/templates?${q}`),
      api<Campaign[]>(`/api/campaigns?${q}`),
    ])
      .then(([s, t, c]) => {
        setSegments(s);
        setTemplates(t);
        setCampaigns(c);
        setError(null);
      })
      .catch((cause) => setError(errorMessage(cause, "Data kampanye gagal dimuat.")));
  }, [partnerId]);

  useEffect(load, [load]);

  const preview = useCallback(async (id: string) => {
    setPreviewing(id);
    try {
      const result = await api<Preview>(`/api/segments/${id}/preview`);
      setPreviews((current) => ({ ...current, [id]: result }));
    } catch (cause) {
      toast.danger("Pratinjau gagal", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setPreviewing(null);
    }
  }, []);

  const pickSegment = (segmentId: string) => {
    setForm((f) => ({ ...f, segmentId }));
    if (segmentId && !previews[segmentId]) void preview(segmentId);
  };

  const createSegment = async () => {
    setCreatingSegment(true);
    try {
      await api("/api/segments", {
        method: "POST",
        body: JSON.stringify({ partnerId, name: "Tagihan jatuh tempo 3 hari", rules: { invoiceStatus: "UNPAID", dueInDays: 3 } }),
      });
      toast.success("Segmen demo dibuat");
      load();
    } catch (cause) {
      toast.danger("Segmen gagal dibuat", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setCreatingSegment(false);
    }
  };

  const canSave = form.name.trim() && form.segmentId && form.templateId;
  const createCampaign = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await api("/api/campaigns", { method: "POST", body: JSON.stringify({ partnerId, ...form, goal: form.goal.trim() || form.name.trim() }) });
      toast.success("Kampanye disimpan", { description: "Jalankan sekarang dari daftar kampanye." });
      setForm({ name: "", goal: "", segmentId: "", templateId: "" });
      load();
    } catch (cause) {
      toast.danger("Kampanye gagal disimpan", { description: errorMessage(cause, "Periksa isian lalu coba lagi.") });
    } finally {
      setSaving(false);
    }
  };

  const run = async (campaign: Campaign) => {
    setRunning(campaign.id);
    try {
      const result = await api<RunResult>(`/api/campaigns/${campaign.id}/run`, { method: "POST" });
      setResults((current) => ({ ...current, [campaign.id]: result }));
      toast.success(`"${campaign.name}" dijalankan`, { description: `Terkirim ${result.sent} dari ${result.total} penerima.` });
      load();
    } catch (cause) {
      toast.danger("Kampanye gagal dijalankan", { description: errorMessage(cause, "Coba lagi sebentar.") });
    } finally {
      setRunning(null);
    }
  };

  const selectedSegment = segments?.find((s) => s.id === form.segmentId);
  const selectedTemplate = templates.find((t) => t.id === form.templateId);
  const sorted = useMemo(() => [...(campaigns ?? [])].reverse(), [campaigns]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kampanye"
        description="Kirim pengingat dan penawaran ke segmen pelanggan. Penawaran hanya sampai ke pelanggan yang bersedia menerima promosi"

      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Campaign list first for immediate operational visibility */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-[15px] font-semibold text-text-primary">Daftar kampanye</h2>
          {campaigns && <span className="text-xs tabular-nums text-text-secondary">{campaigns.length} kampanye</span>}
        </div>
        {!campaigns && !error && <SkeletonGridCards count={3} />}
        {campaigns?.length === 0 && (
          <Card className="rounded-[14px] border border-border bg-surface shadow-soft">
            <EmptyState icon={<Megaphone className="size-5" />} title="Belum ada kampanye" description="Simpan kampanye pertama dari formulir di bawah." />
          </Card>
        )}
        <Stagger className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {sorted.map((c) => {
            const status = CAMPAIGN_STATUS[c.status] ?? { label: c.status, tone: "neutral" as const };
            const sent = c.recipients?.filter((r) => r.sentAt).length ?? 0;
            const replied = c.recipients?.filter((r) => r.repliedAt).length ?? 0;
            const converted = c.recipients?.filter((r) => r.converted).length ?? 0;
            const result = results[c.id];
            return (
              <StaggerItem key={c.id}>
                <Card className="h-full rounded-[14px] border border-border bg-surface p-0 shadow-soft transition-shadow hover:shadow-lift">
                  <div className="flex h-full flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-heading text-[15px] font-semibold text-text-primary">{c.name}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-text-secondary">{c.goal}</p>
                      </div>
                      <Pill tone={status.tone} size="xs" dot={c.status === "SENT"}>{status.label}</Pill>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                      {c.segment && <span className="rounded-md bg-surface-secondary px-2 py-0.5 text-[11px] text-text-secondary">{c.segment.name}</span>}
                      {c.template && (
                        <Pill tone={c.template.category === "MARKETING" ? "retain" : "serve"} size="xs">
                          {TEMPLATE_CATEGORY[c.template.category] ?? c.template.category}
                        </Pill>
                      )}
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-border/70 bg-canvas/70 p-3 text-center">
                      {[
                        ["Terkirim", sent],
                        ["Membalas", replied],
                        ["Konversi", converted],
                      ].map(([label, value]) => (
                        <div key={label as string}>
                          <p className="font-heading text-lg font-semibold leading-none tabular-nums text-text-primary">{value}</p>
                          <p className="mt-1 text-[11px] text-text-secondary">{label}</p>
                        </div>
                      ))}
                    </div>
                    <AnimatePresence>
                      {result && (
                        <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3 flex items-center gap-1.5 text-xs tabular-nums text-success-fg">
                          <Send className="size-3.5 shrink-0" />
                          Terkirim {result.sent} dari {result.total} · dilewati {result.skipped} (tanpa opt-in)
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <Button
                      size="sm"
                      className="mt-4 w-full"
                      variant={c.status === "SENT" ? "secondary" : "primary"}
                      onPress={() => run(c)}
                      isDisabled={running !== null || c.status === "SENT"}
                    >
                      {running === c.id ? <Spinner size="sm" color="current" /> : c.status === "SENT" ? <CheckCheck className="size-3.5" /> : <Rocket className="size-3.5" />}
                      {c.status === "SENT" ? "Sudah dikirim" : "Jalankan sekarang"}
                    </Button>
                  </div>
                </Card>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* Create campaign & segments */}
      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <FadeIn>
          <Card className="h-full rounded-[14px] border border-border bg-surface p-0 shadow-soft">
            <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-white">
                <Plus className="size-4" />
              </span>
              <div>
                <h2 className="font-heading text-[15px] font-semibold text-text-primary">Buat kampanye baru</h2>
                <p className="text-xs text-text-secondary">Pilih segmen dan template pesan, lalu simpan.</p>
              </div>
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <div className="space-y-3.5">
                <TextField value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))}>
                  <Label>Nama kampanye</Label>
                  <Input placeholder="Mis. Pengingat tagihan November" />
                </TextField>
                <TextField value={form.goal} onChange={(goal) => setForm((f) => ({ ...f, goal }))}>
                  <Label>Tujuan</Label>
                  <Input placeholder="Mis. Pelanggan bayar sebelum jatuh tempo" />
                </TextField>
                <AppSelect
                  label="Segmen"
                  placeholder={segments?.length ? "Pilih segmen" : "Belum ada segmen"}
                  items={(segments ?? []).map((s) => ({ id: s.id, label: s.name, description: describeRules(s.rules).join(" · ") }))}
                  value={form.segmentId}
                  onChange={pickSegment}
                  isDisabled={!segments?.length}
                />
                <AppSelect
                  label="Template pesan"
                  placeholder={templates.length ? "Pilih template" : "Belum ada template"}
                  items={templates.map((t) => ({ id: t.id, label: t.name, description: TEMPLATE_CATEGORY[t.category] ?? t.category }))}
                  value={form.templateId}
                  onChange={(templateId) => setForm((f) => ({ ...f, templateId }))}
                  isDisabled={!templates.length}
                />
              </div>

              <div className="flex flex-col rounded-xl border border-dashed border-border bg-canvas/80 p-4">
                <p className="text-xs font-medium text-text-secondary">Ringkasan</p>
                <dl className="mt-3 space-y-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Filter className="mt-0.5 size-4 shrink-0 text-text-secondary" />
                    <div>
                      <dt className="text-xs text-text-secondary">Segmen</dt>
                      <dd className="font-medium text-text-primary">{selectedSegment?.name ?? "—"}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Users className="mt-0.5 size-4 shrink-0 text-text-secondary" />
                    <div>
                      <dt className="text-xs text-text-secondary">Perkiraan penerima</dt>
                      <dd className="font-medium tabular-nums text-text-primary">
                        {form.segmentId ? (previews[form.segmentId] ? `${previews[form.segmentId].count} pelanggan` : <Spinner size="sm" />) : "—"}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MessageSquareText className="mt-0.5 size-4 shrink-0 text-text-secondary" />
                    <div className="min-w-0">
                      <dt className="flex items-center gap-2 text-xs text-text-secondary">
                        Template
                        {selectedTemplate && (
                          <Pill tone={selectedTemplate.category === "MARKETING" ? "retain" : "serve"} size="xs">
                            {TEMPLATE_CATEGORY[selectedTemplate.category] ?? selectedTemplate.category}
                          </Pill>
                        )}
                      </dt>
                      <dd className="font-medium text-text-primary">{selectedTemplate?.name ?? "—"}</dd>
                    </div>
                  </div>
                </dl>
                <AnimatePresence mode="wait">
                  {selectedTemplate && (
                    <motion.div
                      key={selectedTemplate.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-4 rounded-xl rounded-tl-sm border border-border bg-white p-3 text-[13px] leading-5 text-text-primary shadow-soft"
                    >
                      {selectedTemplate.body}
                    </motion.div>
                  )}
                </AnimatePresence>
                {selectedTemplate?.category === "MARKETING" && (
                  <p className="mt-3 flex items-start gap-1.5 text-xs text-text-secondary">
                    <ShieldCheck className="mt-px size-3.5 shrink-0 text-success-fg" />
                    Hanya dikirim ke pelanggan yang opt-in promosi.
                  </p>
                )}
                <Button variant="primary" size="sm" className="mt-4 w-full" isDisabled={!canSave || saving} onPress={createCampaign}>
                  {saving ? <Spinner size="sm" color="current" /> : <CheckCheck className="size-3.5" />}
                  Simpan kampanye
                </Button>
              </div>
            </div>
          </Card>
        </FadeIn>

        <FadeIn delay={0.05}>
          <Card className="h-full rounded-[14px] border border-border bg-surface p-0 shadow-soft">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
              <div>
                <h2 className="font-heading text-[15px] font-semibold text-text-primary">Segmen pelanggan</h2>
                <p className="text-xs text-text-secondary">Aturan dievaluasi saat kampanye dijalankan.</p>
              </div>
              <Button size="sm" variant="secondary" onPress={createSegment} isDisabled={creatingSegment || !partnerId}>
                {creatingSegment ? <Spinner size="sm" color="current" /> : <Plus className="size-3.5" />}
                Segmen demo
              </Button>
            </div>
            <div className="space-y-2.5 p-5">
              {!segments && !error && <SkeletonRows rows={3} />}
              {segments?.length === 0 && (
                <EmptyState icon={<Filter className="size-5" />} title="Belum ada segmen" description="Buat segmen demo untuk mencoba alur kampanye." />
              )}
              {segments?.map((s) => (
                <div key={s.id} className="rounded-xl border border-border bg-canvas/50 p-3.5 transition-colors hover:border-accent/35">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary">{s.name}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {describeRules(s.rules).map((rule) => (
                          <span key={rule} className="rounded-md bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                            {rule}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Button size="sm" variant="ghost" onPress={() => preview(s.id)} isDisabled={previewing === s.id}>
                      {previewing === s.id ? <Spinner size="sm" color="current" /> : <Eye className="size-3.5" />}
                      Pratinjau
                    </Button>
                  </div>
                  <AnimatePresence>{previews[s.id] && <PreviewStrip preview={previews[s.id]} />}</AnimatePresence>
                </div>
              ))}
            </div>
          </Card>
        </FadeIn>
      </div>

      {partnerId && (
        <FadeIn delay={0.1}>
          <TemplatesCard partnerId={partnerId} templates={templates} onSaved={load} />
        </FadeIn>
      )}
    </div>
  );
}
