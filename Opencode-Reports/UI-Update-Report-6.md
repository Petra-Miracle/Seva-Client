# Report Update UI (Putaran 6) — Redesign Menyeluruh, Opening Story & Command Palette

**Tanggal:** 2026-12-28
**Pendekatan Desain:** *Crisp Operational SaaS (Light-First, Terstruktur, Gaya Linear/Intercom Modern)*
**Dokumen Desain:** `docs/superpowers/specs/2026-12-28-sevaai-ui-redesign-design.md`
**Dependency Baru:** Tidak ada (menggunakan stack existing: Next.js `16.4.6`, React `19.3.0`, Tailwind CSS `4.3.3`, HeroUI v3 `^3.2.8`, Framer Motion `^14.14.0`, Chart.js, Lucide Icons, Pusher)

---

## 1. Tujuan

Menaikkan kualitas visual, keterbacaan, konsistensi komponen, aksesibilitas kontras, dan pengalaman mobile seluruh aplikasi **SevaAI Frontend** tanpa menghilangkan satu pun fungsionalitas yang ada, sekaligus menambahkan:

- **Opening page interaktif 3 babak** untuk guest user di `/` yang otomatis masuk ke `/chat`.
- **Smooth Show / Close Sidebar** di konsol maupun `/chat` dengan tombol reopen ikon saja.
- **Command Palette (`Ctrl+K` / `Cmd+K`)** untuk navigasi cepat dan pergantian mitra aktif.

---

## 2. Penyelesaian 10 Temuan Audit UI

| #  | Temuan Audit                                                                                      | Status | Penyelesaian                                                                                                                                                                                                                       |
| :- | :------------------------------------------------------------------------------------------------ | :-----: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1  | Dual-shell, sidebar padat kartu, & label pintasan tertukar                                        | Selesai | Sidebar dirampingkan (`248px` konsol, `264px` chat), label diseragamkan (`Antrean butuh CS` → `/inbox?status=NEEDS_HUMAN`, `Simulator pelanggan` → `/chat`) di desktop maupun mobile drawer.                         |
| 2  | Panel profil pelanggan di Inbox hilang di `< 2xl` & warna bubble terbalik                       | Selesai | Profil pelanggan dapat dibuka sebagai *slide-over drawer* di `< 2xl`; warna bubble diselaraskan (`CUSTOMER` = `bg-ink`, `AGENT` = `bg-accent`, `AI` = `bg-accent-soft`, `BOT` = netral); badge daftar diringkas. |
| 3  | Kontras teks sidebar rendah, `Logo` light kontras lemah, radius bercabang                       | Selesai | Latar sidebar `#0b2228` dengan teks ≥ `62–78%` opacity; `Logo` light memakai `text-accent`; skala radius disatukan di `globals.css`.                                                                                   |
| 4  | Hierarki Dashboard datar & kotak `Bot tanpa AI` terhimpit                                       | Selesai | Alert strip operasional aktif di atas KPI, aksen pada *Tiket terbuka* saat > 0, 3 stat box *Efisiensi AI* ringkas sejajar 1 baris (`AI`, `Bot`, `CS`), `InfoTip` responsif di mobile.                                  |
| 5  | Filter mobile wrap 2–3 baris, status `/chat` tersembunyi di `< sm`, urutan form sebelum data | Selesai | `SegmentedControl` menjadi rail scroll-horizontal 1 baris; status pill tampil di header mobile `/chat`; *Insiden aktif* dan *Daftar kampanye* diprioritaskan di atas form.                                                 |
| 6  | Pola search bar & form tidak seragam                                                              | Selesai | Komponen `SearchField.tsx` baru dipakai di Inbox, Tickets, Outages, dan Knowledge; styling form & tombol disatukan.                                                                                                              |
| 7  | Skala tipografi terpecah & `tabular-nums` tidak merata                                          | Selesai | Skala tipografi lebih disiplin & `tabular-nums` diterapkan pada angka KPI, nominal rupiah, badge count, ID tiket, dan metrik tabel.                                                                                              |
| 8  | Spacing `max-w-[1600px]`, `mb-5` hardcoded di `BotAvatar`, `lg:sticky lg:top-24`          | Selesai | Kontainer `main` menjadi `max-w-[1440px]`; avatar chat memakai alignment `items-start`; Knowledge memakai `lg:sticky lg:top-6`.                                                                                            |
| 9  | Skeleton generik & label `"Data demo"` berulang di 4 tempat                                     | Selesai | Ditambahkan `SkeletonTable`, `SkeletonGridCards`, dan `SkeletonInbox`; label demo diringkas.                                                                                                                                 |
| 10 | `?status=NEEDS_HUMAN` tidak terpakai, newline `BUTTONS` hilang, `SlotCard` tanpa keterangan | Selesai | Inbox membaca query param via `useSearchParams()` dalam `<Suspense>`; `whitespace-pre-wrap` ditambahkan di pesan `BUTTONS`; `SlotCard` menampilkan keterangan `(estimasi H+3)`.                                        |

---

## 3. Rincian Perubahan & File

### File Baru

| File                                                               | Deskripsi                                                                                                                                                                                                                                                                                                                                                                                |
| :----------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/superpowers/specs/2026-12-28-sevaai-ui-redesign-design.md` | Spesifikasi desain lengkap (*Crisp Operational SaaS*).                                                                                                                                                                                                                                                                                                                                 |
| `src/app/page.tsx`                                               | **Opening Page interaktif 3 babak** untuk guest user: (1) ilustrasi SVG pelanggan + router LOS merah berkedip, (2) *typewriter* keluhan + partikel sinyal ke SevaAI, (3) deteksi gangguan area + tiket `#A84F2C` dibuat otomatis lalu **auto-redirect ke `/chat`**. Dilengkapi Play/Pause, klik babak `01`/`02`/`03`, Lewati intro, dan badge status mengambang. |
| `src/hooks/useSidebar.tsx`                                       | Hook & Provider state sidebar desktop berbasis `useSyncExternalStore` + `localStorage` (`seva:consoleSidebar`, `seva:chatSidebar`) tanpa hydration mismatch.                                                                                                                                                                                                                     |
| `src/components/ui/SearchField.tsx`                              | Input pencarian terstandar dengan ikon terintegrasi dan tombol clear (`×`).                                                                                                                                                                                                                                                                                                           |
| `src/components/ui/CommandPalette.tsx`                           | **Command Palette (`Ctrl+K` / `Cmd+K`)** dengan navigasi keyboard (`↑↓`, `Enter`, `Escape`) untuk pindah halaman, buka antrean CS, toggle sidebar, putar ulang intro, dan ganti mitra.                                                                                                                                                                                 |

### File Diubah

| File                                     | Ringkasan Perubahan                                                                                                                                                                                                                                                                                  |
| :--------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next.config.ts`                       | Menghapus redirect `/` → `/dashboard` agar `/` menampilkan halaman pembuka guest.                                                                                                                                                                                                             |
| `src/app/globals.css`                  | Design tokens *Crisp Operational SaaS*, pencahayaan radial lembut di latar halaman, custom scrollbar ramping, dan utility `kbd-chip`.                                                                                                                                                            |
| `src/components/layout/Logo.tsx`       | Perbaikan kontras `tone="light"` (`text-accent` untuk `"AI"`).                                                                                                                                                                                                                                 |
| `src/components/layout/AppSidebar.tsx` | Penambahan `ConsoleShell` dengan transisi `padding-left` mulus, tombol tutup sidebar (`PanelLeftClose`), tombol buka sidebar melayang ikon saja (`PanelLeftOpen`), indikator glowing mint di menu aktif, integrasi `CommandPalette`, dan perbaikan label mobile drawer.                    |
| `src/app/(app)/layout.tsx`             | Membungkus shell dengan `SidebarProvider` + `ConsoleShell`.                                                                                                                                                                                                                                      |
| `src/components/ui/PageHeader.tsx`     | Tipografi & border bawah lebih tajam.                                                                                                                                                                                                                                                                |
| `src/components/ui/motion.tsx`         | `SegmentedControl` single-row horizontal scroll di mobile, `SpotlightCard` hairline modern, transisi lebih halus.                                                                                                                                                                                |
| `src/components/ui/States.tsx`         | Penambahan `SkeletonTable`, `SkeletonGridCards`, dan `SkeletonInbox`.                                                                                                                                                                                                                          |
| `src/components/ui/ConfirmDialog.tsx`  | Penyelarasan radius (`rounded-2xl`) dan shadow overlay.                                                                                                                                                                                                                                            |
| `src/app/(app)/dashboard/page.tsx`     | Alert strip operasional aktif, hierarki KPI dengan aksen peringatan pada tiket terbuka, 3 kotak *Efisiensi AI* sejajar, dan `InfoTip` responsif.                                                                                                                                                 |
| `src/app/(app)/inbox/page.tsx`         | Sinkronisasi filter URL (`?status=...`) dengan `<Suspense>`, slide-over drawer profil pelanggan di `< 2xl`, warna bubble konsisten dengan `/chat`, `SearchField`, dan `SkeletonInbox`.                                                                                                   |
| `src/app/(app)/tickets/page.tsx`       | Ekstraksi `TicketActionButton` keluar komponen, `SearchField`, `SkeletonTable`, dan penataan badge `Gangguan area` yang rapi.                                                                                                                                                                |
| `src/app/(app)/outages/page.tsx`       | Urutan *Insiden aktif* diprioritaskan di atas form, progress bar pemberitahuan (`notified / affected`), dan form seragam.                                                                                                                                                                        |
| `src/app/(app)/campaigns/page.tsx`     | Urutan *Daftar kampanye* diprioritaskan di atas form, `SkeletonGridCards`, dan `tabular-nums`.                                                                                                                                                                                                 |
| `src/app/(app)/knowledge/page.tsx`     | Perbaikan `lg:sticky lg:top-6`, `SearchField`, `SkeletonGridCards`, dan badge `"Populer"` minimalis.                                                                                                                                                                                         |
| `src/app/chat/layout.tsx`              | Membungkus `/chat` dengan `SidebarProvider` (`seva:chatSidebar`).                                                                                                                                                                                                                              |
| `src/app/chat/page.tsx`                | Smooth collapsible sidebar (`264px` ↔ `0px`) + tombol buka ikon saja, quick-chip prompt strip di atas floating composer, `CopyButton` per bubble teks, tombol scroll-to-bottom mengambang, hint `Enter` kirim, status pill tetap terlihat di header mobile, dan perbaikan alignment avatar. |
| `src/components/chat/RichContent.tsx`  | Penambahan `whitespace-pre-wrap` pada pesan `BUTTONS`, `tabular-nums`, dan keterangan `(estimasi H+3)` pada `SlotCard`.                                                                                                                                                                    |

---

## 4. Rekomendasi Library UI Opsional (Belum Dipasang)

- **`cmdk`**: Jika ke depan command palette ingin mendukung scoring/filtering yang lebih kompleks.
- **`vaul`**: Untuk gesture *swipe-to-dismiss* native pada bottom sheet mobile (`/chat` dan drawer profil `/inbox`).
- **`@tanstack/react-table`**: Untuk sorting, pagination, dan konfigurasi kolom lanjutan di tabel Tiket.
- **`react-markdown` + `remark-gfm`**: Jika respons AI mulai memakai format markdown kaya (bold, list, link, tabel).
- **`@number-flow/react`**: Untuk efek *odometer* digit bergulir pada KPI Dashboard.

---

## 5. Hasil Verifikasi

Seluruh pemeriksaan dijalankan setelah perubahan terakhir:

- **`npx tsc --noEmit`**: Lulus (exit code `0`)
- **`npm run lint`** (`eslint`): Lulus (exit code `0`, 0 error, 0 warning)
- **`npm run build`** (`next build` Next.js `16.4.6` Turbopack, Cache Components & Partial Prefetching aktif): Lulus (exit code `0`)

Route ter-prerender statis:

- `/` (Opening Page 3 Babak)
- `/_not-found`
- `/campaigns`
- `/chat`
- `/dashboard`
- `/inbox`
- `/knowledge`
- `/outages`
- `/tickets`
